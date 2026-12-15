import { pages } from './plan.js';
import { controls, layer, pause, presets, requireValue as expect, until } from './controls.js';

const { Soft, Bottom, Inner } = presets;
const option = (doc, lang) => doc.querySelector('button.language-option[data-lang="' + lang + '"]');
const ready = doc => option(doc, 'en') && doc.getElementById('shadowCopy')?.disabled === false;

export async function openPage(frame, page) {
    localStorage.removeItem('phcode-language');
    frame.width = 366;
    const loaded = new Promise(resolve => frame.addEventListener('load', resolve, { once: true }));
    frame.src = page.path;
    await loaded;
    await until(() => ready(frame.contentDocument), 'initial');
    const ui = controls(frame);
    expect(ui.win.location.pathname === page.path && ui.doc.documentElement.lang.toLowerCase() === page.lang, 'language');
    ui.check([Soft]);
    return ui;
}

async function select(ui, code) {
    const path = ui.win.location.pathname;
    option(ui.doc, code).click();
    await until(() => ui.doc.documentElement.lang.toLowerCase() === code &&
        option(ui.doc, code)?.classList.contains('active'), 'language');
    expect(ui.win.document === ui.doc && ui.win.location.pathname === path, 'navigation');
}

async function labels(ui, code) {
    const response = await fetch('/strings/translated/pages/tools/box-shadow-generator/' + code + '.json');
    expect(response.ok, 'translation');
    const { lang, dir, strings } = await response.json();
    const { doc, get, win } = ui;
    expect(lang.toLowerCase() === code && doc.documentElement.lang.toLowerCase() === code &&
        doc.documentElement.dir === dir && win.getComputedStyle(get('Css')).direction === 'ltr', 'language');
    const text = node => node.textContent.trim();
    for (const [node, key] of [[doc.querySelector('h1'), 'TOOL_BOX_SHADOW_GENERATOR'], [get('Add'), 'SHADOW_ADD'],
        [get('OpacityLabel'), 'SHADOW_OPACITY'], [get('Inner'), 'SHADOW_INNER'], [get('Copy'), 'SHADOW_COPY']]) {
        expect(strings[key] && text(node) === strings[key].trim(), 'labels');
    }
    expect(get('Remove').title === strings.SHADOW_REMOVE &&
        get('Remove').getAttribute('aria-label') === strings.SHADOW_REMOVE, 'labels');
    expect(!win.performance.getEntriesByType('resource').some(entry =>
        new URL(entry.name).pathname === '/strings/translated/' + code + '.json'), 'translation');
    return strings;
}

function layout(ui, width) {
    const { doc, win, get } = ui;
    const page = doc.documentElement;
    expect(win.innerWidth === width && page.scrollWidth <= page.clientWidth + 1, 'overflow');
    for (const node of doc.querySelectorAll('.shadow-workbench :is(input,select,button,label,pre,#shadowStage)')) {
        const box = node.getBoundingClientRect();
        expect(box.width > 0 && box.height > 0 && box.left >= -1 && box.right <= page.clientWidth + 1, 'layout');
        if (node.matches('pre,button,label') && node.clientWidth) {
            expect(node.scrollWidth <= node.clientWidth + 1, 'overflow');
        }
    }
    const stage = get('Stage').getBoundingClientRect();
    const panel = doc.querySelector('.shadow-settings').getBoundingClientRect();
    const wide = win.matchMedia('(min-width: 861px)').matches;
    if (width !== 861) expect(wide === (width > 861), 'layout');
    const beside = Math.min(stage.right - panel.left, panel.right - stage.left) <= 1;
    const above = stage.bottom <= panel.top + 1;
    expect(beside === wide && above !== wide, 'layout');
    if (wide) expect(Math.abs(stage.top - panel.top) <= 1, 'alignment');
    function middle(node) {
        const { top, bottom } = node.getBoundingClientRect();
        return (top + bottom) / 2;
    }
    expect(Math.abs(middle(get('Layer')) - middle(doc.querySelector('label[for="shadowLayer"]'))) <= 1 &&
        Math.abs(middle(get('Add')) - middle(get('Remove'))) <= 1, 'alignment');
    for (const button of doc.querySelectorAll('.shadow-presets button')) {
        if (/\s/.test(button.textContent.trim())) continue;
        const text = doc.createRange();
        text.selectNodeContents(button);
        const lines = [...text.getClientRects()].filter(rect => rect.width > 0);
        expect(lines.length && Math.max(...lines.map(rect => rect.top)) <
            Math.min(...lines.map(rect => rect.bottom)) - 1, 'wrapping');
    }
}

export async function exerciseWidths(ui, checkOffsets) {
    for (const width of [320, 366, 390, 860, 861, 1280]) {
        ui.win.frameElement.width = width;
        await until(() => ui.win.innerWidth === width, 'layout');
        await ui.doc.fonts.ready;
        await new Promise(resolve => requestAnimationFrame(resolve));
        layout(ui, width);
        if (checkOffsets && [390, 1280].includes(width)) {
            for (const [key, value] of [['X', 37], ['XSlider', -19], ['XSlider', -100], ['X', 100]]) {
                ui.edit(key, value);
                ui.check([layer([value,12,28,-6,24])]);
            }
            ui.click('Inset');
            ui.check([layer([100,12,28,-6,24], true)]);
            ui.click('Reset');
            ui.check([Soft]);
        }
    }
}

export async function locale(ui, code, direct) {
    if (direct) {
        expect(ui.doc.title && ui.doc.title === ui.doc.querySelector('meta[property="og:title"]').content, 'labels');
        await exerciseWidths(ui, true);
    }
    ui.click('Bottom');
    ui.click('Add');
    ui.click('Inner');
    ui.edit('Opacity', 73);
    const layers = [Bottom, layer([0,3,8,0,73], true)];
    ui.check(layers, 1);
    if (!direct) await select(ui, code);
    const strings = await labels(ui, code);
    await exerciseWidths(ui, false);
    await ui.copy(ui.check(layers, 1), strings.SHADOW_COPIED);
}

export async function changePage(ui) {
    const canLeave = () => ui.win.dispatchEvent(new ui.win.CustomEvent(
        'phcode:before-tool-language-navigation', { cancelable: true }));
    expect(canLeave(), 'navigation');
    ui.click('Dark');
    expect(!canLeave(), 'navigation');
    ui.click('Reset');
    ui.edit('Y', 31);
    expect(!canLeave(), 'navigation');
    ui.click('Reset');
    ui.click('Add');
    expect(!canLeave(), 'navigation');
    ui.edit('Layer', 0, 'change');
    ui.edit('Blur', 43);
    ui.edit('Layer', 1, 'change');
    ui.click('Inner');
    const edited = [layer([0,12,43,-6,24]), Inner];
    ui.check(edited, 1);
    await select(ui, 'es');
    const strings = await labels(ui, 'es');
    await ui.copy(ui.check(edited, 1), strings.SHADOW_COPIED);
    ui.click('Reset');
    ui.check([Soft]);
    expect(canLeave(), 'navigation');
    const frame = ui.win.frameElement;
    const loaded = new Promise(resolve => frame.addEventListener('load', resolve, { once: true }));
    option(ui.doc, 'fr').click();
    await loaded;
    await until(() => ready(frame.contentDocument), 'navigation');
    const fresh = controls(frame);
    expect(fresh.win.location.pathname === pages.find(page => page.lang === 'fr').path, 'navigation');
    await labels(fresh, 'fr');
    fresh.check([Soft]);
}

export async function translatedControls(ui) {
    ui.click('Bottom');
    await select(ui, 'ar');
    const strings = await labels(ui, 'ar');
    ui.check([Bottom]);
    const buttons = [...ui.doc.querySelectorAll('button.tool-accordion-toggle')];
    const groups = [...ui.doc.querySelectorAll('.tool-accordion')].map(el => [...el.querySelectorAll('details')]);
    expect(buttons.length === 2 && groups.length === 2 && groups.every(items => items.length > 1), 'controls');
    const state = index => groups[index].map(item => item.open).join();
    for (const [i, button] of buttons.entries()) {
        const other = state(1 - i);
        for (const open of [true, false]) {
            const name = strings[open ? 'PRICING_FAQ_COLLAPSE_ALL' : 'PRICING_FAQ_EXPAND_ALL'];
            button.click();
            await pause(20);
            expect(groups[i].every(item => item.open === open) && state(1 - i) === other &&
                name && button.title === name && button.getAttribute('aria-label') === name, 'translation');
        }
    }
}
