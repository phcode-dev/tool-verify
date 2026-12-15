import { controls, expect, pause, until } from './controls.js';

const option = (doc, code) => doc.querySelector('button.language-option[data-lang="' + code + '"]');
const heading = doc => doc.querySelector('main h1').textContent.trim();

export async function openPage(frame, page) {
    localStorage.removeItem('phcode-language');
    frame.width = 390;
    const loaded = new Promise(resolve => frame.addEventListener('load', resolve, { once: true }));
    frame.src = page.path;
    await loaded;
    const doc = frame.contentDocument;
    await until(() => option(doc, 'en') && doc.getElementById('cssValue')?.textContent, 'initial');
    const ui = controls(frame);
    expect(ui.win.location.pathname === page.path && doc.documentElement.lang.toLowerCase() === page.lang, 'language');
    expect(doc.title && doc.title === doc.querySelector('meta[property="og:title"]').content &&
        heading(doc) && doc.querySelector('link[rel="canonical"]').href.endsWith(page.path), 'labels');
    ui.initial();
    return ui;
}

export async function layout(ui) {
    const { doc, win, get } = ui;
    for (const width of [320, 390, 860, 861, 1280]) {
        win.frameElement.width = width;
        await until(() => win.innerWidth === width, 'layout');
        await doc.fonts.ready;
        await new Promise(resolve => requestAnimationFrame(resolve));
        const limit = doc.documentElement.clientWidth;
        expect(doc.documentElement.scrollWidth <= limit + 1, 'overflow');
        for (const el of doc.querySelectorAll('#pxRemWorkbench :is(input,button,label,output,#calculation)')) {
            const rect = el.getBoundingClientRect();
            expect(rect.width > 0 && rect.height > 0 && rect.left >= -1 && rect.right <= limit + 1, 'layout');
            if (el.matches('button,label,output') && el.clientWidth) {
                expect(el.scrollWidth <= el.clientWidth + 1, 'overflow');
            }
        }
        const form = get('converter').getBoundingClientRect();
        const chart = get('typeScale').getBoundingClientRect();
        const beside = form.right <= chart.left + 1 || chart.right <= form.left + 1;
        const below = form.bottom <= chart.top + 1;
        // At non-integral device scale a rounded innerWidth can straddle the breakpoint.
        const wide = win.matchMedia('(min-width: 861px)').matches;
        if (width !== 861) expect(wide === (width > 861), 'layout');
        expect(beside === wide && below !== wide, 'alignment');
        if (wide) expect(Math.abs(form.top - chart.top) <= 1, 'alignment');
    }
}

export async function help(ui, labels) {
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
            await pause(0);
            const action = opening ? labels.PRICING_FAQ_COLLAPSE_ALL : labels.PRICING_FAQ_EXPAND_ALL;
            expect(action && button.title === action && button.getAttribute('aria-label') === action &&
                items.every(item => item.open === opening) && pattern(sections[1 - i]) === other, 'translation');
        }
    }
}

export async function locale(ui, code, direct) {
    const { win, doc, field, get } = ui;
    const path = win.location.pathname;
    const title = doc.title;
    const response = await fetch('/strings/translated/pages/tools/px-to-rem/' + code + '.json');
    expect(response.ok, 'translation');
    const { lang, dir, strings } = await response.json();
    expect(heading(doc) === (direct ? strings.TOOL_PX_TO_REM : 'PX to REM Converter'), 'initial');
    ui.edit('rem', '1.75');
    ui.edit('root', '20');
    ui.check('35px');
    if (!direct) {
        option(doc, code).click();
        await until(() => doc.documentElement.lang.toLowerCase() === code &&
            option(doc, code)?.classList.contains('active'), 'language');
    }
    expect(win.document === doc && path === win.location.pathname && doc.title === title, 'navigation');
    expect(lang.toLowerCase() === code && doc.documentElement.dir === dir &&
        heading(doc) === strings.TOOL_PX_TO_REM && ui.copyButton.textContent.trim() === strings.PX_REM_COPY &&
        doc.querySelector('label[for="rootSize"]').textContent.trim() === strings.PX_REM_ROOT, 'labels');
    expect(field('rem').value === '1.75' && field('root').value === '20', 'sync');
    await ui.copy('35px', strings.PX_REM_COPIED);
    ui.edit('root', '0');
    ui.invalid('root', 'px', strings.PX_REM_ROOT_ERROR);
    ui.edit('root', '20');
    ui.check('35px');
    ui.edit('px', '45');
    ui.check('2.25rem');
    ui.clipboard(() => Promise.reject(Error('denied')));
    const verify = ui.intercept(false);
    ui.copyButton.click();
    await pause(0);
    verify('2.25rem');
    expect(ui.status() === strings.PX_REM_SELECTED && win.getSelection().toString() === '2.25rem', 'selection');
    ui.clipboard();
    ui.edit('rem', '1.75');
    await help(ui, strings);
    await layout(ui);
    ui.check('35px');
    expect(!win.performance.getEntriesByType('resource').some(item =>
        /^\/strings\/translated\/[a-z]{2}(-[a-z]{2})?\.json$/.test(new URL(item.name).pathname)), 'translation');
    expect(get('converter').isConnected, 'navigation');
}
