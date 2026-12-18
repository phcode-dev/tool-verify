import { controls, deny, example, expect, near, paint, rect, until } from './controls.js';
import { languages, pages } from './plan.js';

const choice = (doc, lang) => doc.querySelector('button.language-option[data-lang="' + lang + '"]');
const language = doc => doc.documentElement.lang.toLowerCase();

export async function ready(ui, page) {
    const { doc, win } = ui;
    await until(() => choice(doc, 'en') && ui.result.textContent &&
        !ui.button.disabled && !ui.restore.disabled, 'initial');
    expect(win.location.pathname === page.path && language(doc) === page.lang, 'page-language');
    expect(doc.title && doc.title === doc.querySelector('meta[property="og:title"]').content &&
        doc.querySelector('meta[name="description"]').content === doc.querySelector('meta[property="og:description"]').content &&
        doc.querySelector('link[rel="canonical"]').href.endsWith(page.path), 'labels');
    for (const route of pages) {
        const alternate = [...doc.querySelectorAll('link[hreflang]')].find(node => node.hreflang.toLowerCase() === route.lang);
        expect(alternate?.href.endsWith(route.path), 'navigation');
    }
    await doc.fonts.ready;
}

async function visit(frame, page, action) {
    const old = frame.contentDocument;
    const loaded = new Promise(resolve => frame.addEventListener('load', resolve, { once: true }));
    action();
    await loaded;
    expect(old !== frame.contentDocument, 'navigation');
    const ui = controls(frame);
    await ready(ui, page);
    ui.verify(example);
    expect(!ui.status.textContent, 'initial');
    return ui;
}

export function openPage(frame, page) {
    localStorage.removeItem('phcode-language');
    frame.style.width = '390px';
    return visit(frame, page, () => { frame.src = page.path; });
}

async function bundle(lang) {
    const response = await fetch('/strings/translated/pages/tools/flexbox-generator/' + lang + '.json');
    expect(response.ok, 'translation');
    const data = await response.json();
    expect(data.lang.toLowerCase() === lang && ['ltr', 'rtl'].includes(data.dir), 'translation');
    return data;
}

function labels(ui, { lang, dir, strings }) {
    const { doc, inputs } = ui;
    expect(doc.documentElement.dir === dir && language(doc) === lang.toLowerCase() &&
        doc.querySelector('main h1').textContent.trim() === strings.TOOL_FLEXBOX_GENERATOR, 'labels');
    for (const element of doc.querySelectorAll('.tool-workspace [data-i18n], .tool-help [data-i18n^="FLEX_"]')) {
        const wanted = strings[element.dataset.i18n];
        expect(wanted && element.textContent.trim() === wanted, 'translation');
    }
    expect(ui.button.innerText.trim() === strings.FLEX_COPY && ui.restore.innerText.trim() === strings.FLEX_RESET &&
        inputs.width.getAttribute('aria-label') === strings.FLEX_WIDTH &&
        inputs.slider.getAttribute('aria-label') === strings.FLEX_GAP, 'labels');
    for (const [index, key] of ['FLEX_ONE', 'FLEX_TWO', 'FLEX_THREE'].entries()) {
        expect(ui.preview.children[index].innerText.trim() === strings[key], 'translation');
    }
    expect(!ui.win.performance.getEntriesByType('resource').some(resource =>
        /^\/strings\/translated\/[a-z]{2}(?:-[a-z]{2})?\.json$/.test(new URL(resource.name).pathname)), 'translation');
}

export async function switchTo(ui, code) {
    const { doc, win } = ui;
    const before = win.location.href;
    const resources = bundle(code);
    if (language(doc) !== code) {
        // Register before the click, including cached or synchronous changes.
        // This interaction already has a deadline in the browser driver.
        const changed = new Promise(resolve => win.addEventListener('languagechange', resolve, { once: true }));
        choice(doc, code).click();
        const event = await changed;
        expect(event.detail?.language?.toLowerCase() === code, 'switch-language');
    }
    expect(language(doc) === code && choice(doc, code)?.classList.contains('active'), 'active-language');
    const data = await resources;
    expect(doc === ui.frame.contentDocument && win.location.href === before, 'navigation');
    await doc.fonts.ready;
    labels(ui, data);
    return data.strings;
}

function help(ui, text) {
    const groups = [...ui.doc.querySelectorAll('.tool-guide-row')].map(section => ({
        toggle: section.querySelector('.tool-accordion-toggle'), details: [...section.querySelectorAll('details')]
    }));
    expect(groups.length === 2 && groups[0].details.length === 2 && groups[1].details.length === 4, 'controls');
    for (const [index, { toggle, details }] of groups.entries()) {
        const untouched = groups[1 - index].details;
        expect(details.every(item => !item.open) && toggle.title === text.PRICING_FAQ_EXPAND_ALL, 'controls');
        for (const open of [true, false]) {
            const name = open ? text.PRICING_FAQ_COLLAPSE_ALL : text.PRICING_FAQ_EXPAND_ALL;
            toggle.focus({ preventScroll: true });
            toggle.click();
            expect(details.every(item => item.open === open) && untouched.every(item => !item.open), 'controls');
            expect(ui.doc.activeElement === toggle && name && toggle.title === name &&
                toggle.getAttribute('aria-label') === name, 'translation');
        }
    }
}

export async function resize(ui, width) {
    ui.frame.style.width = width + 'px';
    await paint();
    await ui.doc.fonts.ready;
    expect(near(ui.win.innerWidth, width) && near(rect(ui.frame).width, width), 'layout');
}

function bounds(ui) {
    const { doc } = ui;
    const max = doc.documentElement.clientWidth;
    expect(doc.documentElement.scrollWidth <= max + 1, 'overflow');
    for (const element of doc.querySelectorAll('.flex-workbench :is(select, input, button, label, h2)')) {
        const box = rect(element);
        expect(box.left >= -1 && box.right <= max + 1 && box.height && box.width, 'bounds');
        if (element.matches('input, select, button')) {
            expect(box.width >= 44 && box.height >= 44, 'bounds');
        }
        if (element.matches('button, label, h2')) {
            expect(element.scrollWidth <= element.clientWidth + 1, 'overflow');
        }
    }
    const preview = rect(doc.querySelector('.flex-surface'));
    const source = rect(doc.querySelector('.flex-source'));
    const sideBySide = source.left >= preview.right - 1 || preview.left >= source.right - 1;
    const stacked = ui.win.matchMedia('(max-width: 900px)').matches;
    expect(sideBySide !== stacked, 'layout');
    if (sideBySide) {
        expect(near(preview.top, source.top) && near(preview.bottom, source.bottom), 'alignment');
    } else {
        expect(preview.bottom <= source.top && near(preview.width, source.width), 'layout');
    }
}

async function exercise(ui, code) {
    const state = { direction: 'column', wrap: 'nowrap', justify: 'center', align: 'flex-end', gap: '26', width: '320' };
    ui.update(state);
    const strings = await switchTo(ui, code);
    await ui.copy(state, strings.FLEX_COPIED);
    ui.edit('gap', '29');
    const revised = { ...state, gap: '29' };
    await deny(ui, revised, strings.FLEX_BLOCKED);
    await ui.copy(revised, strings.FLEX_COPIED);
    const sizes = ['cs', 'el', 'ml'].includes(code)
        ? [320, 390, 899, 900, 900.25, 900.5, 900.75, 901, 902, 1280]
        : [320, 390, 900, 901, 1280];
    for (const width of sizes) {
        await resize(ui, width);
        bounds(ui);
        ui.verify(revised);
        if (width === 320 || width === 1280) help(ui, strings);
    }
    ui.reset();
}

export async function interfaces(ui, codes) {
    const menu = new Set([...ui.doc.querySelectorAll('button.language-option')].map(button => button.dataset.lang));
    expect(menu.size === languages.length && languages.every(code => menu.has(code)), 'language-menu');
    for (const code of codes) await exercise(ui, code);
}

export async function translatedPage(ui, page) {
    const data = await bundle(page.lang);
    labels(ui, data);
    expect(ui.doc.title.includes(data.strings.TOOL_FLEXBOX_GENERATOR), 'labels');
    await ui.copy(example, data.strings.FLEX_COPIED);
    await exercise(ui, page.lang);
    await ui.copy(example, data.strings.FLEX_COPIED);
}

export async function switching(ui, timed) {
    // Each individual change should be enough to keep a translated visit in
    // the same document. Alternate ordinary page links and menu-only languages.
    for (const [key, value, code] of [
        ['gap', '31', 'de'], ['wrap', 'nowrap', 'fr'], ['width', '220', 'es'],
        ['justify', 'flex-end', 'pt-br'], ['align', 'stretch', 'de'], ['direction', 'column', 'es']
    ]) {
        ui.edit(key, value);
        const state = { ...example, [key]: value };
        for (const lang of [code, 'ar', 'en']) {
            const text = await timed(() => switchTo(ui, lang), 'switch-timeout');
            await timed(() => ui.copy(state, text.FLEX_COPIED), 'action-timeout');
        }
        ui.reset();
    }
    const french = pages.find(page => page.lang === 'fr');
    const clean = await timed(() => visit(ui.frame, french, () => choice(ui.doc, 'fr').click()), 'load-timeout');
    const english = await timed(() => visit(ui.frame, pages[0], () => choice(clean.doc, 'en').click()), 'load-timeout');
    await timed(() => english.copy(example), 'action-timeout');
}
