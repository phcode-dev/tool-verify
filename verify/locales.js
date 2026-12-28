import { bundles, pages } from './plan.js';
import { controls, expect, pause, publicSample, until } from './controls.js';

const option = (doc, code) => doc.querySelector('button.language-option[data-lang="' + code + '"]');
const heading = doc => doc.querySelector('main h1').textContent.trim();

export async function translated(ui, code) {
    const { win, doc } = ui;
    const response = await fetch(bundles + code + '.json');
    expect(response.ok, 'translation');
    const { lang, dir, strings } = await response.json();
    expect(lang.toLowerCase() === code && strings.TOOL_REMOVE_DUPLICATE_LINES, 'translation');
    await until(() => doc.documentElement.lang.toLowerCase() === code &&
        option(doc, code)?.classList.contains('active') && heading(doc) === strings.TOOL_REMOVE_DUPLICATE_LINES, 'language');
    expect(win.document === doc && doc.documentElement.dir === dir, 'language');
    ui.words = strings;
}

export async function openPage(frame, page) {
    localStorage.removeItem('phcode-language');
    frame.width = 390;
    frame.height = 844;
    const loaded = new Promise(resolve => frame.addEventListener('load', resolve, { once: true }));
    frame.src = page.path;
    await loaded;
    const ui = controls(frame);
    const { doc, win } = ui;
    expect(win.location.pathname === page.path && doc.title &&
        doc.title === doc.querySelector('meta[property="og:title"]').content &&
        doc.querySelector('link[rel="canonical"]').href.endsWith(page.path), 'navigation');
    await translated(ui, page.lang);
    ui.empty();
    ui.masks();
    return ui;
}

export async function changeLanguage(ui, code) {
    const { win, doc } = ui;
    const path = win.location.pathname;
    option(doc, code).click();
    await translated(ui, code);
    expect(win.document === doc && win.location.pathname === path, 'navigation');
}

export async function untouched(ui) {
    const frame = ui.win.frameElement;
    const loaded = new Promise(resolve => frame.addEventListener('load', resolve, { once: true }));
    const next = pages.find(p => p.lang === 'de');
    option(ui.doc, next.lang).click();
    await loaded;
    expect(frame.contentDocument !== ui.doc && frame.contentWindow.location.pathname === next.path, 'navigation');
    const fresh = controls(frame);
    await translated(fresh, next.lang);
    fresh.empty();
}

function labels(ui) {
    const pairs = [
        [ui.input.labels[0], 'ALPHA_INPUT'], [ui.output.labels[0], 'RDL_OUTPUT'],
        [ui.open, 'ALPHA_OPEN'], [ui.sample, 'ALPHA_EXAMPLE'], [ui.clear, 'ALPHA_CLEAR'],
        [ui.option.labels[0], 'RDL_IGNORE'], [ui.copy, 'ALPHA_COPY'], [ui.download, 'ALPHA_DOWNLOAD']
    ];
    for (const [element, key] of pairs) {
        expect(ui.words[key] && element.textContent.trim() === ui.words[key], 'labels');
    }
    expect(ui.words.ALPHA_INPUT_HINT && ui.input.placeholder === ui.words.ALPHA_INPUT_HINT, 'labels');
}

export function help(ui) {
    const groups = [...ui.doc.querySelectorAll('.tool-guide-row')].map(group => ({
        button: group.querySelector('.tool-accordion-toggle'), items: [...group.querySelectorAll('details')]
    }));
    expect(groups.length === 2 && groups.every(g => g.items.length >= 2), 'controls');
    function action(button, key) {
        expect(ui.words[key] && button.title === ui.words[key] &&
            button.getAttribute('aria-label') === ui.words[key], 'translation');
    }
    for (const [i, { button, items }] of groups.entries()) {
        const other = groups[1 - i].items;
        const before = other.map(item => item.open);
        button.focus({ preventScroll: true });
        expect(ui.doc.activeElement === button, 'controls');
        action(button, 'PRICING_FAQ_EXPAND_ALL');
        for (const expanded of [true, false]) {
            button.click();
            action(button, expanded ? 'PRICING_FAQ_COLLAPSE_ALL' : 'PRICING_FAQ_EXPAND_ALL');
            expect(items.every(item => item.open === expanded) &&
                other.every((item, j) => item.open === before[j]), 'controls');
        }
    }
}

// A current result must remain selectable if the browser refuses either export.
export async function refused(ui, expected) {
    const attempted = [], legacy = [];
    const command = ui.doc.execCommand;
    ui.clipboard(async value => {
        attempted.push(value);
        throw Error('denied');
    });
    ui.doc.execCommand = verb => { legacy.push(verb); return false; };
    try {
        ui.copy.click();
        await pause(0);
        expect(attempted.length === 1 && attempted[0] === expected &&
            legacy.length === 1 && legacy[0] === 'copy', 'copy');
        expect(ui.status() === ui.words.JSON_TREE_COPY_ERROR && ui.output.value === expected, 'recovery');
        ui.output.focus({ preventScroll: true });
        ui.output.select();
        expect(ui.output.value.slice(ui.output.selectionStart, ui.output.selectionEnd) === expected, 'selection');
    } finally {
        ui.doc.execCommand = command;
        ui.clipboard();
    }
    const create = ui.win.URL.createObjectURL;
    const before = ui.saves.length;
    let attempts = 0;
    ui.win.URL.createObjectURL = () => { attempts++; throw Error('blocked'); };
    try {
        ui.download.click();
        await pause(0);
        expect(attempts === 1 && ui.saves.length === before &&
            ui.status() === ui.words.JSON_TREE_DOWNLOAD_ERROR && ui.output.value === expected, 'recovery');
    } finally {
        ui.win.URL.createObjectURL = create;
    }
    await ui.both(expected, 'Cruise_cleaned.txt');
}

export async function locale(ui, page, more) {
    expect(ui.doc.documentElement.lang.toLowerCase() === page.lang, 'initial');
    const original = 'Arco\narco\nMonte\nArco';
    const exact = 'Arco\narco\nMonte', folded = 'Arco\nMonte';
    labels(ui);
    ui.edit(original);
    ui.result(original, exact, 3, 1);
    await ui.both(exact);
    ui.toggle();
    ui.result(original, folded, 2, 2, true);
    await ui.both(folded);
    ui.clear.click();
    ui.empty(true);
    ui.toggle();
    await ui.read('Cruise.txt', original, original);
    ui.result(original, exact, 3, 1);
    await ui.both(exact, 'Cruise_cleaned.txt');
    ui.toggle();
    for (const code of [page.lang, ...more]) {
        if (code !== page.lang) await changeLanguage(ui, code);
        labels(ui);
        ui.result(original, folded, 2, 2, true);
        ui.toggle();
        ui.result(original, exact, 3, 1);
        ui.toggle();
        ui.result(original, folded, 2, 2, true);
        await ui.both(folded, 'Cruise_cleaned.txt');
        await refused(ui, folded);
        await ui.read('unreadable.txt', new Uint8Array([0xff]), original, ui.words.ALPHA_FILE_ERROR);
        ui.result(original, folded, 2, 2, true);
        await ui.saved(folded, 'Cruise_cleaned.txt');
        help(ui);
        ui.masks();
    }
    ui.clear.click();
    ui.empty(true);
    labels(ui);
    expect(!ui.win.performance.getEntriesByType('resource').some(item =>
        /^\/strings\/translated\/[a-z]{2}(-[a-z]{2})?\.json$/.test(new URL(item.name).pathname)), 'translation');
}

function geometry(ui) {
    const { win, doc, input, output } = ui;
    const limit = doc.documentElement.clientWidth;
    expect(doc.documentElement.scrollWidth <= limit + 1, 'overflow');
    const a = input.getBoundingClientRect(), b = output.getBoundingClientRect();
    const wide = win.matchMedia('(min-width: 721px)').matches;
    if (wide) {
        expect(Math.abs(a.top - b.top) <= 1 && (a.right <= b.left || b.right <= a.left), 'alignment');
    } else {
        expect(a.bottom <= b.top && a.width > 0 && b.width > 0, 'alignment');
    }
    const top = a.top + win.scrollY;
    const buttons = [ui.open, ui.input.value ? ui.clear : ui.sample, ui.copy, ui.download, ui.option.labels[0]];
    for (const target of buttons) {
        const rect = target.getBoundingClientRect();
        expect(ui.visible(target) && rect.width >= 44 && rect.height >= 44, 'layout');
        expect(rect.left >= -1 && rect.right <= limit + 1 && target.scrollWidth <= target.clientWidth + 1, 'overflow');
        if (!target.disabled) {
            target.scrollIntoView({ block: 'center', behavior: 'instant' });
            const { left, top, width, height } = target.getBoundingClientRect();
            expect(target.contains(doc.elementFromPoint(left + width / 2, top + height / 2)), 'controls');
        }
    }
    return top;
}

export async function widths(ui, checkpoint) {
    const { win, doc } = ui;
    for (const code of ['en', 'ar', 'ml', 'es']) {
        if (code !== 'en') {
            checkpoint();
            ui.sample.click();
            await changeLanguage(ui, code);
            ui.clear.click();
        }
        for (const [width, height] of [[320, 640], [390, 844], [720, 390], [721, 390],
            [768, 1024], [844, 390], [1024, 768], [1366, 780], [721, 780], [1280, 780], [721, 780]]) {
            win.frameElement.width = width;
            win.frameElement.height = height;
            await until(() => win.innerWidth === width && win.innerHeight === height, 'layout');
            await doc.fonts.ready;
            await new Promise(resolve => requestAnimationFrame(resolve));
            ui.empty();
            const top = geometry(ui);
            ui.sample.click();
            ui.result(publicSample.original, publicSample.exact, 5, 2);
            expect(Math.abs(geometry(ui) - top) <= 1, 'alignment');
            ui.toggle();
            ui.result(publicSample.original, publicSample.folded, 4, 3, true);
            await ui.both(publicSample.folded);
            ui.toggle();
            ui.clear.click();
            ui.empty();
            expect(Math.abs(ui.input.getBoundingClientRect().top + win.scrollY - top) <= 1, 'alignment');
        }
    }
}
