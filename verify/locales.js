import { controls, expect, outline, pause, until } from './controls.js';

const option = (doc, code) => doc.querySelector('button.language-option[data-lang="' + code + '"]');
const heading = doc => doc.querySelector('main h1').textContent.trim();

export async function openPage(frame, page) {
    localStorage.removeItem('phcode-language');
    frame.width = 390;
    const loaded = new Promise(resolve => frame.addEventListener('load', resolve, { once: true }));
    frame.src = page.path;
    await loaded;
    const doc = frame.contentDocument;
    await until(() => option(doc, 'en') && doc.getElementById('clipCss')?.textContent && !doc.getElementById('clipCopy').disabled, 'initial');
    const ui = controls(frame);
    expect(ui.win.location.pathname === page.path && doc.documentElement.lang.toLowerCase() === page.lang, 'language');
    expect(doc.title && doc.title === doc.querySelector('meta[property="og:title"]').content &&
        heading(doc) && doc.querySelector('link[rel="canonical"]').href.endsWith(page.path), 'labels');
    ui.check(outline.hexagon);
    return ui;
}


export async function layout(ui, width, height = 850) {
    const { doc, win, get } = ui;
    const frame = win.frameElement;
    frame.width = width;
    frame.height = height;
    await until(() => Math.abs(win.innerWidth - width) < 2, 'layout');
    await doc.fonts.ready;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const limit = doc.documentElement.clientWidth;
    expect(doc.documentElement.scrollWidth <= limit + 1, 'overflow');
    const buttons = doc.querySelectorAll('.clip-workbench :is(button,select,input[type=range],label[for=clipFile])');
    expect(buttons.length > 12, 'controls');
    const occupied = [];
    for (const node of buttons) {
        if (node.hidden) continue;
        const rect = node.getBoundingClientRect();
        expect(rect.width >= 44 && rect.height >= 44 && rect.left >= -1 && rect.right <= limit + 1, 'bounds');
        if (!node.hasAttribute('data-point')) {
            for (const box of occupied) {
                expect(rect.bottom <= box.top + 0.1 || rect.top >= box.bottom - 0.1 ||
                    rect.right <= box.left + 0.1 || box.right <= rect.left + 0.1, 'layout');
            }
            occupied.push(rect);
        }
        if (node.matches('button')) expect(node.scrollWidth <= node.clientWidth + 1, 'wrapping');
    }
    const drawing = get('Canvas').getBoundingClientRect(), settings = get('Settings').getBoundingClientRect();
    if (win.matchMedia('(min-width: 861px)').matches) {
        expect(Math.abs(drawing.top - settings.top) < 1 &&
            (drawing.right <= settings.left + 1 || settings.right <= drawing.left + 1), 'alignment');
    } else expect(drawing.bottom <= settings.top + 1, 'alignment');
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
    const { win, doc, get } = ui;
    const original = win.location.pathname;
    const response = await fetch('/strings/translated/pages/tools/clip-path-generator/' + code + '.json');
    expect(response.ok, 'translation');
    const { lang, dir, strings } = await response.json();
    get('Add').click();
    if (!direct) {
        option(doc, code).click();
        await until(() => doc.documentElement.lang === code && heading(doc) === strings.TOOL_CLIP_PATH_GENERATOR, 'language');
    }
    expect(win.document === doc && original === win.location.pathname, 'navigation');
    expect(doc.documentElement.lang === code && code === lang && doc.documentElement.dir === dir &&
        heading(doc) === strings.TOOL_CLIP_PATH_GENERATOR, 'language');
    const labels = doc.querySelectorAll('main [data-i18n^=CLIP_]');
    expect(labels.length >= 30, 'labels');
    for (const label of labels) {
        const text = strings[label.dataset.i18n];
        expect(text && label.textContent.trim() === text, 'labels');
    }
    expect(get('Point').selectedIndex === 1 && ui.dots()[1].getAttribute('aria-label') ===
        strings.CLIP_POINT + ' 2, X 50%, Y 0%', 'selection');
    ui.check('25,0 50,0 75,0 100,50 75,100 25,100 0,50');
    expect(win.getComputedStyle(get('Css')).direction === 'ltr' && win.getComputedStyle(get('X')).direction === 'ltr', 'css');
    if (dir === 'rtl') {
        const pair = doc.querySelector('[data-i18n=CLIP_A3] bdi');
        expect(pair?.textContent === '25% 50%' && win.getComputedStyle(pair).direction === 'ltr', 'translation');
        pair.closest('details').open = true;
        const spans = [0, 4].map(index => {
            const range = doc.createRange();
            range.setStart(pair.firstChild, index);
            range.setEnd(pair.firstChild, index + 3);
            return range.getBoundingClientRect();
        });
        const [a, b] = spans;
        expect(a.width && b.width && (a.top < b.top || a.left < b.left), 'translation');
    }
    await layout(ui, 320);
    get('Remove').click();
    ui.check(outline.hexagon);
    await ui.copy(strings.CLIP_COPIED);
    await help(ui, strings);
    if (['ar','ml','de'].includes(code)) {
        const { replacePhoto } = await import('./journeys.js');
        await replacePhoto(ui, strings);
    }
    await layout(ui, 390);
    expect(!win.performance.getEntriesByType('resource').some(entry =>
        /^\/strings\/translated\/[a-z]{2}(-[a-z]{2})?\.json$/.test(new URL(entry.name).pathname)), 'translation');
}
