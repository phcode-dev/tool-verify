import { pages } from './plan.js';
import { expect, openPage, read, tick, until, visible } from './controls.js';

export async function resize(ui, width, height = 844) {
    const { win, doc } = ui;
    win.frameElement.width = width;
    win.frameElement.height = height;
    await until(() => win.innerWidth === width && win.innerHeight === height, 'layout');
    await doc.fonts.ready;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    expect(doc.documentElement.scrollWidth <= width + 1, 'overflow');
}

async function dictionary(code) {
    const data = JSON.parse(await read('/strings/translated/pages/tools/html-to-markdown/' + code + '.json'));
    expect(data.lang === code, 'translation');
    return data.strings;
}

function labels(doc, strings) {
    const labels = doc.querySelectorAll('main [data-i18n^="HTMD_"], main h1, .privacy-badge [data-i18n], .tools-cta [data-i18n]');
    expect(labels.length >= 24, 'labels');
    for (const label of labels) {
        const text = strings[label.dataset.i18n];
        expect(text && label.textContent.trim() === text, 'labels');
    }
    const badge = doc.querySelector('.privacy-badge [data-i18n="HTML_VIEWER_PRIVACY_BADGE"]');
    const cta = doc.querySelector('.tools-cta [data-i18n="TOOLS_CTA_WEB"]');
    expect(badge?.textContent === strings.HTML_VIEWER_PRIVACY_BADGE &&
        cta?.getAttribute('href') === 'https://web.phcode.dev/' && cta.relList.contains('noopener'), 'navigation');
    expect(doc.querySelector('#htmd-copy').getAttribute('aria-label') === strings.HTMD_COPY, 'labels');
}

async function help(ui, strings) {
    const sections = [...ui.doc.querySelectorAll('.tool-guide-row')].map(section => ({
        button: section.querySelector('.tool-accordion-toggle'), items: [...section.querySelectorAll('details')]
    }));
    expect(sections.length === 2 && sections.every(s => s.button && s.items.length > 1), 'controls');
    const pattern = section => section.items.map(item => item.open).join();
    for (const [i, section] of sections.entries()) {
        const { button, items } = section;
        const other = pattern(sections[1 - i]);
        for (let n = 0; n < 2; n++) {
            const opening = !items.every(item => item.open);
            button.focus({ preventScroll: true });
            expect(ui.doc.activeElement === button, 'controls');
            button.click();
            await tick();
            const action = opening ? strings.PRICING_FAQ_COLLAPSE_ALL : strings.PRICING_FAQ_EXPAND_ALL;
            expect(action && button.title === action && button.getAttribute('aria-label') === action &&
                items.every(item => item.open === opening) && pattern(sections[1 - i]) === other, 'translation');
        }
    }
}

async function checkLanguage(ui, code, strings) {
    const { doc, get, status, win } = ui;
    await until(() => doc.documentElement.lang.toLowerCase() === code && status.textContent === strings.HTMD_READY, 'language');
    expect(doc.documentElement.dir === (code === 'ar' ? 'rtl' : 'ltr'), 'language');
    labels(doc, strings);
    expect(visible(doc.querySelector('.privacy-badge')) && visible(doc.querySelector('.tools-cta')), 'layout');
    for (const [editor, text] of [[ui.editor(), strings.HTMD_HTML], [ui.result(), strings.HTMD_RESULT]]) {
        const label = get(editor.getAttribute('aria-labelledby'));
        expect(label?.textContent.trim() === text && win.getComputedStyle(editor).direction === 'ltr', 'translation');
    }
    await help(ui, strings);
    expect(!win.performance.getEntriesByType('resource').some(entry =>
        /^\/strings\/translated\/[a-z]{2}(-[a-z]{2})?\.json$/.test(new URL(entry.name).pathname)), 'translation');
}

export async function published() {
    for (const page of pages) {
        const strings = await dictionary(page.lang);
        const initial = new DOMParser().parseFromString(await read(page.path), 'text/html');
        expect(initial.documentElement.lang.toLowerCase() === page.lang &&
            initial.querySelector('#open').textContent.trim() === strings.HTMD_OPEN, 'language');
        labels(initial, strings);
        const description = initial.querySelector('meta[name=description]').content;
        expect(description.trim() && [...description].length <= 160 &&
            initial.querySelector('meta[property="og:description"]').content === description &&
            initial.querySelector('meta[property="twitter:description"]').content === description, 'labels');
        expect(initial.querySelector('link[rel=canonical]').href === 'https://phcode.dev' + page.path, 'navigation');
        const ui = await openPage(page);
        await ui.file('hills.htm', '<h2>Peña Alta</h2>', '## Peña Alta');
        await checkLanguage(ui, page.lang, strings);
        const picker = ui.doc.querySelector('#open');
        expect(visible(picker) && picker.innerText.trim() === strings.HTMD_OPEN, 'labels');
        await ui.save('hills.md', '## Peña Alta');
        await ui.copy('## Peña Alta');
    }
}

export async function switchLanguage(ui) {
    const { doc, input, output, win } = ui;
    const markup = '<h2>Base camp</h2><p>Bring a <strong>torch</strong>.</p>';
    const expected = '## Base camp\n\nBring a **torch**.';
    await ui.edit(markup);
    await ui.ready(expected);
    for (const code of ['es', 'ar']) {
        const strings = await dictionary(code);
        const menu = [...doc.querySelectorAll('.language-selector-btn')].find(visible);
        menu.click();
        const option = doc.querySelector('.language-selector.open button[data-lang="' + code + '"]');
        expect(visible(option), 'language');
        option.click();
        await checkLanguage(ui, code, strings);
        expect(win.document === doc && input.value === markup && output.value === expected, 'navigation');
        await resize(ui, 1101);
        const left = doc.querySelector('.htmd-input-stage').getBoundingClientRect();
        const right = ui.get('htmd-source-view').getBoundingClientRect();
        expect(left.width && right.width && Math.abs(left.top - right.top) <= 1, 'alignment');
        await resize(ui, 390);
    }
    await ui.save('document.md', expected);
}
