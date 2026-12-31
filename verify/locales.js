import { controls, expect, pause, until } from './controls.js';
import { pages } from './plan.js';

const option = (doc, code) => doc.querySelector('button.language-option[data-lang="' + code + '"]');
const heading = doc => doc.querySelector('main h1').textContent.trim();

async function ready(frame, page) {
    const doc = frame.contentDocument;
    await until(() => option(doc, 'en') && doc.getElementById('ratioRounding')?.textContent, 'initial');
    const ui = controls(frame);
    expect(ui.win.location.pathname === page.path && doc.documentElement.lang.toLowerCase() === page.lang, 'language');
    expect(doc.title && doc.title === doc.querySelector('meta[property="og:title"]').content &&
        heading(doc) && doc.querySelector('link[rel="canonical"]').href.endsWith(page.path), 'labels');
    ui.source(1920, 1080);
    ui.check('16:9', 1280, 720);
    return ui;
}

export async function openPage(frame) {
    localStorage.removeItem('phcode-language');
    frame.width = 390;
    frame.height = 850;
    const loaded = new Promise(resolve => frame.addEventListener('load', resolve, { once:true }));
    frame.src = pages[0].path;
    await loaded;
    return ready(frame, pages[0]);
}

export async function layout(ui) {
    const { doc, win, get, panel } = ui;
    const frame = win.frameElement;
    const actions = [...panel.querySelectorAll('button,label[for=ratioFile]')];
    const inputs = [...panel.querySelectorAll('.ratio-input input')];
    expect(actions.length === 11 && inputs.length === 4, 'controls');
    for (const width of [320, 390, 844, 899, 900, 901, 1280]) {
        frame.width = width;
        frame.height = width === 844 ? 390 : 850;
        await until(() => Math.abs(win.innerWidth - width) < 2, 'layout');
        await doc.fonts.ready;
        await new Promise(resolve => requestAnimationFrame(resolve));
        const limit = doc.documentElement.clientWidth;
        expect(doc.documentElement.scrollWidth <= limit + 1, 'overflow');
        const boxes = [];
        for (const button of actions) {
            const r = button.getBoundingClientRect();
            expect(!(button.control || button).disabled && r.width >= 44 && r.height >= 44 &&
                r.left >= -1 && r.right <= limit + 1, 'bounds');
            expect(button.scrollWidth <= button.clientWidth + 1, 'wrapping');
            for (const box of boxes) {
                expect(r.bottom <= box.top + 0.1 || r.top >= box.bottom - 0.1 ||
                    r.right <= box.left + 0.1 || box.right <= r.left + 0.1, 'layout');
            }
            boxes.push(r);
        }
        for (const field of inputs) {
            const value = field.getBoundingClientRect(), unit = field.nextElementSibling.getBoundingClientRect();
            expect(!field.disabled && value.width > 0 && value.height > 0 &&
                value.left >= 0 && value.right <= limit + 1 && win.getComputedStyle(field).direction === 'ltr', 'bounds');
            if (width >= 375) expect(unit.width && unit.left >= value.right - 1, 'alignment');
        }
        const controls = get('Controls').getBoundingClientRect(), result = get('Result').getBoundingClientRect();
        if (width < 900) expect(controls.bottom <= result.top + 1 && get('Compact').offsetWidth, 'alignment');
        else expect(Math.abs(controls.top - result.top) <= 1 && !get('Compact').offsetWidth &&
            (result.right <= controls.left + 1 || controls.right <= result.left + 1), 'alignment');
    }
}

async function help(ui, labels) {
    const sections = [...ui.doc.querySelectorAll('.tool-guide-row')].map(section => ({
        button: section.querySelector('.tool-accordion-toggle'), items: [...section.querySelectorAll('details')]
    }));
    expect(sections.length === 2 && sections[0].items.length === 2 && sections[1].items.length === 5, 'controls');
    const pattern = section => section.items.map(item => item.open).join();
    for (const [i, section] of sections.entries()) {
        const { button, items } = section;
        const other = pattern(sections[1 - i]);
        for (let n = 0; n < 2; n++) {
            const opening = !items.every(item => item.open);
            button.focus({ preventScroll:true });
            expect(ui.doc.activeElement === button, 'controls');
            button.click();
            await pause(0);
            const action = opening ? labels.PRICING_FAQ_COLLAPSE_ALL : labels.PRICING_FAQ_EXPAND_ALL;
            expect(action && button.title === action && button.getAttribute('aria-label') === action &&
                items.every(item => item.open === opening) && pattern(sections[1 - i]) === other, 'translation');
        }
    }
}

export async function locale(ui, code) {
    const { win, doc, get, text } = ui;
    const frame = win.frameElement;
    const response = await fetch('/strings/translated/pages/tools/aspect-ratio-calculator/' + code + '.json');
    expect(response.ok, 'translation');
    const { lang, dir, strings } = await response.json();
    await ui.photo(21, 14, 'webp');
    ui.edit('NewWidth', 853);
    await ui.load([ui.file('invalid')], true, 'FileError');
    const old = get('Image').src;
    const previousTitle = doc.title;
    ui.check('3:2', 853, 569, 'Round', true);
    option(doc, code).click();
    await until(() => doc.documentElement.lang === code && heading(doc) === strings.TOOL_ASPECT_RATIO_CALCULATOR, 'language');
    expect(win.document === doc && win.location.pathname === pages[0].path && get('Image').src === old, 'navigation');
    expect(lang === code && doc.documentElement.dir === dir && text('Rounding') === strings.RATIO_ROUND &&
        text('Error') === strings.RATIO_FILEERROR && win.getComputedStyle(get('Css')).direction === 'ltr', 'language');
    const labels = doc.querySelectorAll('main [data-i18n^=RATIO_]');
    expect(labels.length >= 35, 'labels');
    for (const label of labels) {
        const translated = strings[label.dataset.i18n];
        expect(translated && label.textContent.trim() === translated.trim(), 'labels');
    }
    expect(get('Swap').title === strings.RATIO_SWAP && get('Swap').getAttribute('aria-label') === strings.RATIO_SWAP &&
        get('Result').getAttribute('aria-label') === strings.RATIO_RESULT, 'translation');
    ui.source(21, 14);
    const output = ui.check('3:2', 853, 569, 'Round', true);
    await ui.copy('Size', output.size);
    expect(text('Status') === strings.RATIO_COPIED, 'translation');
    await help(ui, strings);
    await layout(ui);
    expect(!win.performance.getEntriesByType('resource').some(entry =>
        /^\/strings\/translated\/[a-z]{2}(-[a-z]{2})?\.json$/.test(new URL(entry.name).pathname)), 'translation');
    ui.reset();
    expect(text('Rounding') === strings.RATIO_HINT, 'translation');
    const page = pages.find(p => p.lang === code);
    if (page) {
        const loaded = new Promise(resolve => frame.addEventListener('load', resolve, { once:true }));
        option(doc, code).click();
        await loaded;
        const direct = await ready(frame, page);
        expect(direct.doc !== doc && direct.doc.title !== previousTitle &&
            heading(direct.doc) === strings.TOOL_ASPECT_RATIO_CALCULATOR, 'navigation');
        direct.edit('NewHeight', 540);
        await direct.copy('Size', direct.check('16:9', 960, 540).size);
    }
}
