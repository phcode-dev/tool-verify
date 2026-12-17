import { cases, pages } from './plan.js';
import {
    frame, check, pause, until, read, output, press, labels, open,
    pending, setup, generate, menu, change, clipboard
} from './entry.js';

const line = 'lorem ipsum dolor sit amet';
const result = doc => output(doc).value;
const announcement = doc => read(doc, '.tool-sr-live').textContent;
const noConfirmation = doc => !read(doc, '.is-copied, .tool-error[role="alert"]') && !announcement(doc);
const empty = doc => !result(doc) && read(doc, '#copyBtn').disabled && read(doc, '#clearBtn').disabled;
const hasMenu = doc => read(doc, 'button.language-option.active');
const tests = {
    async startup() {
        const doc = await open('en', false);
        await pending(0, () => {
            check(empty(doc) && read(doc, '#generateBtn').disabled, 'initial');
            setup(doc, 'words', 2);
        });
        await until(() => result(doc) === 'lorem ipsum' && hasMenu(doc), 'initial');
        check(!read(doc, '#generateBtn').disabled && !read(doc, '#copyBtn').disabled);
        await change(doc, 'fr');
        check(result(doc) === 'lorem ipsum' && read(doc, '#countInput').value === '2', 'language');
        press(doc, '#clearBtn');
        check(empty(doc), 'reset');
        press(doc, '#generateBtn');
        check(result(doc) === 'lorem ipsum', 'recovery');
    },
    async 'before-dictionary'() {
        const doc = await open('pt-br', false);
        const writes = [];
        clipboard(doc, async value => { writes.push(value); });
        await pending(1, async () => {
            await until(() => result(doc));
            check(!hasMenu(doc) && generate(doc, 'words', 5) === line, 'initial');
            press(doc, '#copyBtn');
            await until(() => writes.length === 1 && announcement(doc), 'copy');
            check(writes[0] === line && read(doc, '#copyBtn.is-copied') && announcement(doc) === 'Copiado!', 'translation');
        });
        await until(() => hasMenu(doc), 'language');
        check(result(doc) === line && writes.length === 1, 'sync');
        press(doc, '#copyBtn');
        await until(() => writes.length === 2 && announcement(doc) === 'Copiado!', 'translation');
        check(writes[1] === line, 'copy');
    },
    async 'static-menu'() {
        const doc = await open('es', false);
        const german = await labels('de');
        await pending(2, async () => {
            await until(() => result(doc));
            check(!hasMenu(doc) && generate(doc, 'words', 5) === line, 'initial');
            menu(doc, 'a[hreflang="de"]');
        });
        await until(() => doc.documentElement.lang === 'de' &&
            read(doc, '#generateLabel').textContent === german.TOOLS_GENERATE, 'translation');
        check(frame.contentDocument === doc && doc.location.pathname === pages.find(p => p.locale === 'es').path &&
            result(doc) === line &&
            read(doc, '#typeSelect').value === 'words' && read(doc, '#countInput').value === '5', 'navigation');
    },
    async 'number-errors'() {
        const doc = await open();
        const number = read(doc, '#countInput');
        check(generate(doc, 'words', 5) === line);
        for (const bad of [0, -3, 101, 2.5, '']) {
            let rejected = false;
            number.addEventListener('invalid', () => { rejected = true; }, { once: true });
            generate(doc, 'sentences', bad);
            check(rejected && !number.validity.valid && result(doc) === line, 'bounds');
        }
        check(generate(doc, 'words', 1) === 'lorem' && number.validity.valid, 'recovery');
    },
    async hundred() {
        const doc = await open();
        const text = generate(doc, 'words', '1e2');
        check(read(doc, '#countInput').valueAsNumber === 100 &&
            text.startsWith(line + ' ') && text.split(' ').length === 100, 'bounds');
    },
    async 'empty-field'() {
        const doc = await open('fr');
        const writes = [];
        clipboard(doc, async value => { writes.push(value); });
        const french = await labels('fr');
        generate(doc, 'words', 5);
        press(doc, '#copyBtn');
        await until(() => announcement(doc) === french.TOOLS_COPIED && read(doc, '#copyBtn.is-copied'), 'copy');
        press(doc, '#clearBtn');
        press(doc, '#copyBtn');
        await pause(0);
        check(empty(doc) && noConfirmation(doc) && writes.length === 1 && writes[0] === line, 'reset');
        check(generate(doc, 'words', 1) === 'lorem' && !read(doc, '#copyBtn').disabled, 'recovery');
        press(doc, '#copyBtn');
        await until(() => writes[1] === 'lorem' && announcement(doc), 'copy');
        generate(doc, 'words', 2);
        check(noConfirmation(doc) && result(doc) === 'lorem ipsum', 'reset');
    },
    async 'blocked-copy'() {
        const doc = await open('es');
        const failure = (await labels('es')).JSON_TREE_COPY_ERROR;
        let attempts = 0, retries = 0;
        clipboard(doc, async () => { attempts++; throw Error(); },
            command => { if (command === 'copy') retries++; return false; });
        generate(doc, 'words', 5);
        press(doc, '#copyBtn');
        await until(() => read(doc, '.tool-error[role="alert"]')?.textContent === failure, 'copy');
        check(attempts === 1 && retries === 1 && !announcement(doc) && result(doc) === line, 'copy');
        output(doc).select();
        check(output(doc).selectionStart === 0 && output(doc).selectionEnd === line.length, 'selection');
        press(doc, '#clearBtn');
        check(empty(doc) && noConfirmation(doc), 'reset');
        check(generate(doc, 'words', 2) === 'lorem ipsum', 'recovery');
    },
    async 'late-rejection'() {
        const doc = await open();
        for (const replace of [false, true]) {
            let deny, retries = 0;
            clipboard(doc, () => new Promise((_, reject) => { deny = reject; }),
                () => { retries++; return false; });
            generate(doc, 'words', 5);
            press(doc, '#copyBtn');
            await until(() => deny, 'copy');
            if (replace) generate(doc, 'words', 1);
            else press(doc, '#clearBtn');
            deny(Error());
            await pause(0);
            check(noConfirmation(doc) && !retries && (replace ? result(doc) === 'lorem' : empty(doc)), 'reset');
        }
    },
    async 'keep-selection'() {
        const doc = await open('es');
        const original = generate(doc, 'words', 7, false);
        check(original.split(' ').length === 7, 'bounds');
        output(doc).focus();
        output(doc).setSelectionRange(1, 6);
        for (const locale of ['it', 'pt-br', 'es']) {
            await change(doc, locale);
            check(result(doc) === original && output(doc).selectionStart === 1 &&
                output(doc).selectionEnd === 6, 'selection');
            check(!read(doc, '#startWithLorem').checked && read(doc, '#typeSelect').value === 'words' &&
                read(doc, '#countInput').value === '7', 'language');
        }
        press(doc, '#clearBtn');
        await change(doc, 'de');
        check(empty(doc), 'reset');
    },
    async 'fresh-page'() {
        const doc = await open();
        menu(doc, 'button[data-lang="es"]');
        const path = pages.find(page => page.locale === 'es').path;
        await until(() => {
            const next = frame.contentDocument;
            // Navigation can expose the new document before its first element has parsed.
            return next && next !== doc && next.location.pathname === path && next.documentElement?.lang === 'es' &&
                hasMenu(next) && output(next)?.value.startsWith('Lorem ipsum');
        }, 'navigation');
    },
    async names() {
        for (const locale of ['es', 'pt-br', 'ar']) {
            const doc = await open(locale === 'ar' ? 'en' : locale);
            const dict = locale === 'ar' ? await change(doc, locale) : await labels(locale);
            const menus = doc.querySelectorAll('.language-selector-btn');
            check(menus.length === 2, 'labels');
            for (const button of menus) {
                check(button.getAttribute('aria-label') === dict.SELECT_LANGUAGE, 'labels');
            }
            check(output(doc).getAttribute('aria-label') === dict.TOOL_LOREM_OUTPUT_LABEL &&
                read(doc, '#clearBtn').getAttribute('aria-label') === dict.TOOLS_CLEAR, 'labels');
            const name = field => doc.getElementById(read(doc, field).getAttribute('aria-labelledby'));
            check(name('#typeSelect')?.textContent === dict.TOOLS_GENERATE, 'labels');
            for (const unit of ['words', 'paragraphs', 'sentences']) {
                setup(doc, unit, 3);
                const selected = read(doc, '#typeSelect').selectedOptions[0];
                check(name('#countInput') === selected &&
                    selected.textContent === dict['TOOL_LOREM_' + unit.toUpperCase()], 'labels');
            }
        }
    },
    async 'narrow-screen'() {
        const doc = await open('de');
        const text = generate(doc, 'paragraphs', 100);
        const field = output(doc);
        check(field.readOnly && field.dataset.clarityMask === 'true' && text.split('\n\n').length === 100);
        for (const locale of ['ml', 'ar']) {
            await change(doc, locale);
            for (const [width, height] of [[320, 640], [640, 320]]) {
                frame.width = width;
                frame.height = height;
                await until(() => doc.defaultView.innerWidth === width, 'layout');
                await doc.fonts.ready;
                const root = doc.documentElement;
                check(root.scrollWidth <= root.clientWidth + 1, 'overflow');
                for (const selector of ['#countInput', '#typeSelect', '.tool-checkbox-label',
                    '#copyBtn', '#clearBtn', '#generateBtn', '.tool-guide .tool-accordion-toggle',
                    '.tool-faq .tool-accordion-toggle']) {
                    const rect = read(doc, selector).getBoundingClientRect();
                    check(rect.width >= 44 && rect.height >= 44 && rect.left >= -1 &&
                        rect.right <= root.clientWidth + 1, 'layout');
                }
                check(field.value === text && field.dir === 'ltr' &&
                    field.scrollWidth <= field.clientWidth + 1 && field.scrollHeight > field.clientHeight, 'wrapping');
                field.scrollTop = 60;
                check(field.scrollTop > 0, 'overflow');
                field.select();
                check(field.selectionStart === 0 && field.selectionEnd === text.length, 'selection');
            }
        }
        press(doc, '#clearBtn');
        check(empty(doc), 'reset');
    },
    async 'sample-instructions'() {
        const doc = await open();
        const help = read(doc, '.tool-help');
        const questions = [...help.querySelectorAll('.tool-faq details')];
        check(questions.length === 5 && !/1500s/.test(help.textContent), 'preview');
        const controls = [...read(doc, '#typeSelect').options].map(item => item.textContent.trim());
        check(controls.join('/') === 'Paragraphs/Sentences/Words');
        const example = generate(doc, 'words', 5);
        check(example === line && example.length === 26 && read(help, '.tool-guide').textContent.includes(example), 'preview');
        for (const enabled of [false, true]) {
            const tokens = generate(doc, 'words', 100, enabled).trim().split(/\s+/);
            check(tokens.length === 100, 'bounds');
            if (enabled) check(tokens.slice(0, 5).join(' ') === line, 'preview');
        }
        for (const [topic, phrase] of [['characters', 'Word Counter'], ['language', 'Latin']]) {
            const disclosure = questions.find(el => read(el, 'summary').textContent.toLowerCase().includes(topic));
            check(disclosure, 'labels');
            press(disclosure, 'summary');
            const answer = read(disclosure, 'p');
            await until(() => disclosure.open && answer.offsetHeight > 0, 'layout');
            check(answer.textContent.includes(phrase), 'preview');
        }
        const original = generate(doc, 'words', 5);
        await change(doc, 'es');
        check(original === line && result(doc) === original, 'language');
        press(doc, '#clearBtn');
        check(!result(doc), 'reset');
        press(doc, '#generateBtn');
        check(result(doc) === original, 'recovery');
        const translated = await labels('es');
        for (const item of questions) {
            for (const node of item.querySelectorAll('[data-i18n]')) {
                check(node.textContent.trim() === translated[node.dataset.i18n], 'translation');
            }
        }
    },
    async 'help-groups'() {
        const doc = await open();
        for (const locale of ['en', 'ar']) {
            const dict = locale === 'en' ? await labels(locale) : await change(doc, locale);
            for (const [thisGroup, otherGroup] of [['.tool-guide', '.tool-faq'], ['.tool-faq', '.tool-guide']]) {
                const group = read(doc, thisGroup);
                const items = Array.from(group.querySelectorAll('details'));
                const toggle = read(group, '.tool-accordion-toggle');
                const otherOpen = () => read(doc, otherGroup + ' details[open]');
                const label = value => toggle.title === value && toggle.getAttribute('aria-label') === value;
                check(items.length > 1 && label(dict.PRICING_FAQ_EXPAND_ALL), 'labels');
                press(group, 'summary');
                check(items[0].open && !otherOpen(), 'controls');
                press(group, 'summary');
                toggle.click();
                await until(() => items.every(item => item.open) && label(dict.PRICING_FAQ_COLLAPSE_ALL), 'labels');
                check(!otherOpen(), 'controls');
                toggle.click();
                await until(() => items.every(item => !item.open) && label(dict.PRICING_FAQ_EXPAND_ALL), 'labels');
                check(!otherOpen(), 'controls');
            }
        }
        const paths = doc.defaultView.performance.getEntriesByType('resource').map(r => new URL(r.name).pathname);
        check(paths.some(path => path.endsWith('/lorem-ipsum-generator/ar.json')) &&
            !paths.some(path => /^\/strings\/translated\/(?!languages\.)[^/]+\.json$/.test(path)), 'translation');
    }
};

let samplePage;
async function sample({ unit, size, fixed }) {
    samplePage ??= await open();
    const doc = samplePage;
    press(doc, '#clearBtn');
    check(empty(doc), 'reset');
    const text = generate(doc, unit, size, fixed);
    check(text && text.trim() === text && !read(doc, '#copyBtn').disabled);
    if (unit === 'words') {
        check(/^[a-z]+( [a-z]+)*$/.test(text) && text.split(' ').length === size, 'bounds');
        if (fixed) check(text.split(' ').slice(0, 5).join(' ') === line.split(' ').slice(0, size).join(' '), 'initial');
    } else {
        const lines = text.split('\n\n');
        for (const block of lines) {
            check(block.endsWith('.') && block.slice(0, -1).split('. ').every(phrase =>
                /^[A-Z][a-z]+(?:,? [a-z]+)+$/.test(phrase)), 'preview');
        }
        if (unit === 'sentences') {
            check(!text.includes('\n') && text.match(/\./g)?.length === size, 'bounds');
        } else {
            check(lines.length === size && lines.every(p => p.split('. ').length > 1), 'bounds');
        }
        check(text.startsWith('Lorem ipsum dolor sit amet,') === fixed && text.endsWith('.'), 'initial');
    }
}

const rows = [];
for (const item of cases) {
    let status = 'pass';
    try {
        if (item.unit) await sample(item);
        else await tests[item.id]();
    } catch (error) {
        status = error.message && error.message !== 'pass' ? error.message : 'browser';
    }
    rows.push({ id: item.id, status });
}
await fetch('/done', { method: 'POST', body: JSON.stringify(rows) });
