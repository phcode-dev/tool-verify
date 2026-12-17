import { cases, pages } from './plan.js';
import {
    frame, check, pause, until, read, output, single, press, labels, open,
    pending, setField, setOptions, generate, menu, change, clipboard
} from './entry.js';

const count = doc => read(doc, '#bulkCount');
const batch = doc => output(doc).value;
const copyOne = '#copySingleBtn';
const copyMany = '#copyAllBtn';
const alert = doc => read(doc, '.tool-error[role="alert"]');
const spoken = doc => read(doc, '.tool-sr-live').textContent;
const quiet = doc => !alert(doc) && !spoken(doc) && !read(doc, '.is-copied');

function identifiers(text, expected, uppercase = false, compact = false) {
    const rows = text.split('\n');
    check(rows.length === expected && new Set(rows).size === expected, 'bounds');
    for (const value of rows) {
        check(value === (uppercase ? value.toUpperCase() : value.toLowerCase()), 'preview');
        const groups = value.split('-');
        check(groups.map(part => part.length).join() === (compact ? '32' : '8,4,4,4,12'), 'preview');
        const hex = groups.join('');
        check(/^[a-f\d]{32}$/i.test(hex) && hex[12] === '4' && /^[89ab]$/i.test(hex[16]), 'preview');
    }
    return rows;
}

function checkCleared(doc) {
    check(!batch(doc) && single(doc) === '-' && read(doc, copyOne).disabled &&
        read(doc, copyMany).disabled && quiet(doc), 'reset');
}

async function copy(doc, button, text, locale = 'en') {
    const { TOOLS_COPIED } = await labels(locale);
    const values = [];
    clipboard(doc, async value => { values.push(value); });
    press(doc, button);
    await until(() => read(doc, button).classList.contains('is-copied') && spoken(doc) === TOOLS_COPIED, 'copy');
    check(!alert(doc) && values.length === 1 && values[0] === text && text.length > 0, 'copy');
}

const tests = {
    async 'first-batch'() {
        const doc = await open('en', false);
        const actions = ['#clearBtn', '#generateBtn', '#bulkGenerateBtn'].map(key => read(doc, key));
        await pending(2, () => {
            check(actions.every(button => button.disabled) && read(doc, copyOne).disabled &&
                read(doc, copyMany).disabled && !batch(doc), 'initial');
            setField(doc, '#bulkCount', '3');
        });
        await until(() => actions.every(button => !button.disabled) && !read(doc, copyOne).disabled, 'initial');
        check(!batch(doc) && read(doc, copyMany).disabled, 'initial');
        press(doc, '#bulkGenerateBtn');
        identifiers(batch(doc), 3);
        press(doc, '#clearBtn');
        checkCleared(doc);
        press(doc, '#generateBtn');
        identifiers(single(doc), 1);
        check(!read(doc, copyOne).disabled && read(doc, copyMany).disabled, 'recovery');
    },
    async 'menu-during-startup'() {
        const doc = await open('pt-br', false);
        let saved, example;
        await pending(0, async () => {
            await until(() => single(doc).length === 36, 'initial');
            check(!read(doc, 'button.language-option.active'), 'initial');
            setOptions(doc, true, true);
            example = single(doc);
            saved = generate(doc, 7);
            identifiers(saved, 7, true, true);
            output(doc).setSelectionRange(4, 12);
            menu(doc, 'a[hreflang="de"]');
        });
        await until(() => read(doc, 'button.language-option.active')?.dataset.lang === 'de', 'language');
        check(frame.contentDocument === doc && doc.location.pathname === pages.find(p => p.locale === 'pt-br').path,
            'navigation');
        const retained = () => batch(doc) === saved && single(doc) === example && count(doc).value === '7' &&
            output(doc).selectionStart === 4 && output(doc).selectionEnd === 12 &&
            read(doc, '#uppercaseCheckbox').checked && read(doc, '#noHyphensCheckbox').checked;
        check(retained(), 'sync');
        await change(doc, 'ar');
        check(retained() && doc.documentElement.dir === 'rtl', 'language');
        await change(doc, 'fr');
        check(retained(), 'language');
    },
    async 'copy-at-launch'() {
        const doc = await open('es', false);
        let success, error;
        await pending(1, async () => {
            await until(() => single(doc).length === 36, 'initial');
            check(!read(doc, 'button.language-option.active'), 'initial');
            const writes = [];
            clipboard(doc, async text => { writes.push(text); });
            press(doc, copyOne);
            await until(() => read(doc, copyOne).classList.contains('is-copied'), 'copy');
            success = spoken(doc);
            let denied = false;
            clipboard(doc, async text => {
                writes.push(text);
                throw Error();
            }, command => {
                denied = command === 'copy';
                return false;
            });
            press(doc, copyOne);
            await until(() => alert(doc), 'copy');
            error = alert(doc).textContent;
            check(!spoken(doc) && denied && writes.length === 2 && writes.every(text => text === single(doc)), 'copy');
        });
        await until(() => read(doc, 'button.language-option.active'), 'language');
        const strings = await labels('es');
        check(success === strings.TOOLS_COPIED && error === strings.JSON_TREE_COPY_ERROR &&
            alert(doc)?.textContent === error, 'translation');
        const loads = doc.defaultView.performance.getEntriesByType('resource').map(r => new URL(r.name).pathname);
        check(!loads.some(path => /^\/strings\/translated\/(en|es)\.json$/.test(path)), 'translation');
        press(doc, '#clearBtn');
        checkCleared(doc);
    },
    async 'copied-example'() {
        const doc = await open();
        const example = single(doc);
        identifiers(example, 1);
        await copy(doc, copyOne, example);
        await change(doc, 'pt-br');
        check(single(doc) === example && !batch(doc), 'sync');
        press(doc, '#generateBtn');
        const replacement = single(doc);
        identifiers(replacement, 1);
        check(replacement !== example && quiet(doc), 'reset');
        await change(doc, 'es');
        check(single(doc) === replacement, 'language');

        const fresh = await open();
        menu(fresh, 'button[data-lang="de"]');
        await until(() => frame.contentDocument !== fresh && frame.contentDocument?.location.pathname ===
            pages.find(p => p.locale === 'de').path && read(frame.contentDocument, '#uuidDisplay')?.textContent.length === 36,
            'navigation');
    },
    async 'quantity-notation'() {
        const doc = await open();
        for (const [notation, size] of [['1e2', 100], ['1.0', 1], ['2E1', 20], ['010', 10]]) {
            identifiers(generate(doc, notation), size);
            check(count(doc).valueAsNumber === size && count(doc).validity.valid, 'bounds');
        }
    },
    async 'reject-bad-input'() {
        const doc = await open();
        const good = generate(doc, 6);
        identifiers(good, 6);
        let errors = 0;
        count(doc).addEventListener('invalid', () => errors++);
        for (const invalid of ['-2', '0', '', '1.5', '101']) {
            const before = errors;
            check(generate(doc, invalid) === good && !read(doc, copyMany).disabled, 'sync');
            check(!count(doc).validity.valid && errors > before, 'bounds');
        }
        identifiers(generate(doc, '2'), 2);
        check(count(doc).validity.valid, 'recovery');
    },
    async 'change-appearance'() {
        const doc = await open();
        const original = [single(doc), ...identifiers(generate(doc, 4), 4)];
        for (const [upper, short] of [[false, true], [true, true], [true, false], [false, false]]) {
            setOptions(doc, upper, short);
            const actual = [single(doc), ...identifiers(batch(doc), 4, upper, short)];
            identifiers(single(doc), 1, upper, short);
            const normalize = id => id.toLowerCase().replaceAll('-', '');
            check(original.every((id, index) => normalize(id) === normalize(actual[index])), 'sync');
        }
        press(doc, '#generateBtn');
        identifiers(single(doc), 1);
        check(single(doc) !== original[0] && batch(doc) === original.slice(1).join('\n'), 'sync');
    },
    async 'independent-buttons'() {
        const doc = await open();
        const writes = [];
        clipboard(doc, async value => { writes.push(value); });
        check(!read(doc, copyOne).disabled && read(doc, copyMany).disabled, 'initial');
        press(doc, copyMany);
        press(doc, copyOne);
        const first = single(doc);
        press(doc, '#clearBtn');
        checkCleared(doc);
        press(doc, copyOne);
        const next = generate(doc, 2);
        check(read(doc, copyOne).disabled && !read(doc, copyMany).disabled, 'controls');
        press(doc, copyMany);
        press(doc, '#clearBtn');
        press(doc, copyMany);
        await pause(0);
        check(writes.length === 2 && writes[0] === first && writes[1] === next, 'copy');
        checkCleared(doc);
    },
    async 'copy-and-reset'() {
        const doc = await open('fr');
        const generated = identifiers(generate(doc, 3), 3);
        setOptions(doc, true, false);
        const formatted = generated.join('\n').toUpperCase();
        check(batch(doc) === formatted, 'sync');
        await copy(doc, copyMany, formatted, 'fr');
        press(doc, '#clearBtn');
        checkCleared(doc);
        press(doc, '#generateBtn');
        identifiers(single(doc), 1, true);
        await copy(doc, copyOne, single(doc), 'fr');
        press(doc, '#clearBtn');
        checkCleared(doc);
    },
    async 'permission-error'() {
        const doc = await open('de');
        const expected = (await labels('de')).JSON_TREE_COPY_ERROR;
        const values = generate(doc, 5);
        await copy(doc, copyMany, values, 'de');
        let attempts = 0, fallback = 0;
        clipboard(doc, async text => {
            if (text === values) attempts++;
            throw Error();
        }, command => {
            if (command === 'copy') fallback++;
            return false;
        });
        press(doc, copyMany);
        await until(() => alert(doc)?.textContent === expected, 'copy');
        check(attempts === 1 && fallback === 1 && !spoken(doc) && !read(doc, '.is-copied'), 'copy');
        output(doc).select();
        check(batch(doc) === values && output(doc).selectionStart === 0 &&
            output(doc).selectionEnd === values.length, 'selection');
        press(doc, '#clearBtn');
        checkCleared(doc);
        await copy(doc, copyMany, generate(doc, 1), 'de');
    },
    async 'expired-request'() {
        const doc = await open();
        for (const button of [copyOne, copyMany]) {
            const original = button === copyOne ? single(doc) : generate(doc, 8);
            let block, written, retries = 0;
            clipboard(doc, text => new Promise((resolve, reject) => {
                written = text;
                block = reject;
            }), () => { retries++; return false; });
            press(doc, button);
            await until(() => block && written === original, 'copy');
            if (button === copyOne) press(doc, '#clearBtn');
            else generate(doc, 3);
            block(Error());
            // Give both the clipboard rejection and the fallback continuation a turn.
            await pause(0);
            check(quiet(doc) && retries === 0, 'copy');
            if (button === copyOne) checkCleared(doc);
            else identifiers(batch(doc), 3);
        }
    },
    async 'small-screen'() {
        const doc = await open();
        frame.width = 320;
        await until(() => doc.documentElement.clientWidth === 320, 'layout');
        for (const locale of ['en', 'ml', 'ar']) {
            const strings = locale === 'en' ? await labels(locale) : await change(doc, locale);
            check(count(doc).getAttribute('aria-label') === strings.TOOL_UUID_BULK_COUNT &&
                read(doc, copyOne).getAttribute('aria-label') === strings.TOOLS_COPY, 'labels');
            await doc.fonts.ready;
            const controls = Array.from(doc.querySelectorAll('.tool-panel button, .tool-panel label, #bulkCount'));
            const inspect = () => {
                check(controls.length >= 8 && doc.documentElement.scrollWidth <= 321, 'overflow');
                for (const node of controls) {
                    const { left, right, width, height } = node.getBoundingClientRect();
                    check(width >= 44 && height >= 44 && left >= -0.5 && right <= 320.5, 'layout');
                }
            };
            inspect();
            press(doc, '#generateBtn');
            generate(doc, 4);
            inspect();
            press(doc, '#clearBtn');
            checkCleared(doc);
            inspect();
        }
    },
    async 'random-bytes'() {
        const doc = await open();
        identifiers(generate(doc, 5), 5);
        // Exercise the browser's native byte source when randomUUID is unavailable.
        const source = doc.defaultView.crypto;
        const readBytes = source.getRandomValues.bind(source);
        const samples = [];
        Object.defineProperties(source, {
            randomUUID: { value: undefined, configurable: true },
            getRandomValues: { configurable: true, value(target) {
                const result = readBytes(target);
                if (target.byteLength === 16) samples.push(Array.from(result));
                return result;
            } }
        });
        const ids = identifiers(generate(doc, 12), 12);
        check(source.randomUUID === undefined && samples.length === ids.length, 'events');
        // Every random bit outside the fixed version and variant must survive.
        ids.forEach((id, index) => {
            const bytes = id.match(/[0-9a-f]{2}/g).map(pair => Number.parseInt(pair, 16));
            check(bytes.length === 16 && bytes.every((byte, offset) => {
                const changed = byte ^ samples[index][offset];
                return offset === 6 ? changed % 16 === 0 : offset === 8 ? changed % 64 === 0 : changed === 0;
            }), 'preview');
        });
    },
    async 'translated-sections'() {
        const doc = await open();
        for (const locale of ['en', 'ar']) {
            const strings = locale === 'en' ? await labels(locale) : await change(doc, locale);
            for (const [selector, peer] of [['.tool-guide', '.tool-faq'], ['.tool-faq', '.tool-guide']]) {
                const group = read(doc, selector);
                const entries = Array.from(group.querySelectorAll('details'));
                const toggle = read(group, '.tool-accordion-toggle');
                const otherClosed = () => !read(doc, peer + ' details[open]');
                const named = text => toggle.title === text && toggle.getAttribute('aria-label') === text;
                check(entries.length >= 2 && named(strings.PRICING_FAQ_EXPAND_ALL), 'labels');
                press(entries[0], 'summary');
                check(entries[0].open && otherClosed(), 'controls');
                press(entries[0], 'summary');
                toggle.click();
                await until(() => entries.every(item => item.open) && named(strings.PRICING_FAQ_COLLAPSE_ALL), 'labels');
                check(otherClosed(), 'controls');
                toggle.click();
                await until(() => entries.every(item => !item.open) && named(strings.PRICING_FAQ_EXPAND_ALL), 'labels');
                check(otherClosed(), 'controls');
            }
        }
        const files = doc.defaultView.performance.getEntriesByType('resource').map(r => new URL(r.name).pathname);
        check(files.some(path => path.endsWith('/uuid-generator/ar.json')) &&
            !files.some(path => /^\/strings\/translated\/(?!languages\.)[^/]+\.json$/.test(path)), 'translation');
    }
};

let gridPage;
async function sample({ size, uppercase, compact }) {
    gridPage ??= await open();
    setOptions(gridPage, uppercase, compact);
    identifiers(generate(gridPage, size), size, uppercase, compact);
    check(!read(gridPage, copyMany).disabled && output(gridPage).readOnly, 'controls');
}

const rows = [];
for (const item of cases) {
    let status = 'pass';
    try {
        if (item.size) await sample(item);
        else await tests[item.id]();
    } catch (error) {
        status = error.message && error.message !== 'pass' ? error.message : 'browser';
    }
    rows.push({ id: item.id, status });
}
await fetch('/done', { method: 'POST', body: JSON.stringify(rows) });
