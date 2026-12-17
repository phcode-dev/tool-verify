import { pages } from './plan.js';
import { controls, example, expect, picture, results, save, select, until, visible } from './controls.js';

export async function openPage(frame, page) {
    localStorage.removeItem('phcode-language');
    frame.width = 390;
    frame.height = 850;
    const loaded = new Promise(resolve => frame.addEventListener('load', resolve, { once:true }));
    frame.src = page.path;
    await loaded;
    const ui = controls(frame);
    const { doc, get, win } = ui;
    await until(() => !get('Choose')?.disabled && !get('Sample')?.disabled &&
        doc.querySelector('button.language-option[data-lang=en]'), 'initial');
    expect(win.location.pathname === page.path && doc.documentElement.lang === page.lang, 'language');
    expect(doc.title && doc.title === doc.querySelector('meta[property="og:title"]').content &&
        doc.querySelector('link[rel="canonical"]').href.endsWith(page.path), 'labels');
    expect(visible(get('Choose')) && visible(get('Sample')) && !visible(get('Handoff')) &&
        !ui.rows().length, 'initial');
    return ui;
}

async function dictionary(code) {
    const response = await fetch('/strings/translated/pages/tools/jpg-to-png/' + code + '.json');
    expect(response.ok, 'translation');
    const bundle = await response.json();
    expect(bundle.lang === code, 'translation');
    return bundle;
}

function labels({ doc, rows }, { lang, dir, strings }) {
    expect(doc.documentElement.lang === lang && doc.documentElement.dir === dir &&
        doc.querySelector('main h1').textContent.trim() === strings.TOOL_JPG_TO_PNG, 'language');
    const workspace = doc.querySelector('.image-workspace');
    const labels = workspace.querySelectorAll('[data-i18n]');
    expect(labels.length >= 10, 'labels');
    for (const el of labels) {
        const text = strings[el.dataset.i18n];
        expect(text && el.textContent.trim() === text, 'labels');
    }
    for (const el of workspace.querySelectorAll('[data-i18n-aria-label]')) {
        const text = strings[el.dataset.i18nAriaLabel];
        expect(text && el.getAttribute('aria-label') === text, 'labels');
    }
    for (const row of rows()) {
        const key = row.dataset.state === 'ready' ? 'WEBP_READY' : 'WEBP_ERROR_DECODE';
        expect(row.querySelector('.image-message').textContent === strings[key], 'translation');
    }
}

export async function layout({ win, doc }, width, height = 850) {
    const frame = win.frameElement;
    frame.width = width;
    frame.height = height;
    await until(() => win.innerWidth === width && win.innerHeight === height, 'layout');
    await doc.fonts.ready;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const limit = doc.documentElement.clientWidth;
    expect(doc.documentElement.scrollWidth <= limit + 1, 'overflow');
    const occupied = [];
    const targets = [...doc.querySelectorAll('.image-workspace button, .image-workspace a')].filter(visible);
    expect(targets.length >= 2, 'controls');
    for (const node of targets) {
        const box = node.getBoundingClientRect();
        expect(box.width >= 44 && box.height >= 44 && box.left >= -1 && box.right <= limit + 1, 'bounds');
        expect(node.scrollWidth <= node.clientWidth + 1 && node.scrollHeight <= node.clientHeight + 1, 'wrapping');
        for (const other of occupied) {
            expect(box.bottom <= other.top + 0.1 || box.top >= other.bottom - 0.1 ||
                box.left >= other.right - 0.1 || box.right <= other.left + 0.1, 'layout');
        }
        occupied.push(box);
    }
}

export async function translatedPage(ui, lang) {
    const bundle = await dictionary(lang);
    labels(ui, bundle);
    await layout(ui, 320);
    await example(ui);
    labels(ui, bundle);
    await layout(ui, 390);
}

async function change(ui, bundle) {
    const { doc, win } = ui;
    const path = win.location.pathname;
    const menu = [...doc.querySelectorAll('.language-selector-btn')].find(visible);
    menu.click();
    const item = doc.querySelector('.language-selector.open button[data-lang="' + bundle.lang + '"]');
    expect(item, 'language');
    item.click();
    await until(() => {
        expect(win.document === doc && win.location.pathname === path, 'navigation');
        return doc.documentElement.lang === bundle.lang &&
            doc.querySelector('main h1').textContent.trim() === bundle.strings.TOOL_JPG_TO_PNG;
    }, 'language');
    labels(ui, bundle);
}

export async function switchLanguage(ui) {
    const photo = await picture(ui, 'marina.jfif');
    select(ui, [photo]);
    const [row] = await results(ui, 'ready');
    const before = await save(ui, row, 'marina.png');
    for (const code of ['fr', 'ar', 'en']) {
        await change(ui, await dictionary(code));
        const [current] = await results(ui, 'ready');
        expect(current.querySelector('.image-name').textContent === photo.name, 'sync');
        const after = await save(ui, current, 'marina.png');
        expect(after.length === before.length && before.every((b,i) => b === after[i]), 'sync');
    }
}

export async function narrow(ui, group = 0) {
    const { availableLanguages } = await (await fetch('/strings/translated/languages.json')).json();
    const languages = availableLanguages.map(item => item.code);
    expect(languages.length === 37 && new Set(languages).size === 37 && languages[0] === 'en', 'language');
    // The default visit and the four localized visits share the full menu.
    // Each group starts in English with a fresh three-file batch.
    expect(group >= 0 && group < pages.length, 'language');
    const codes = languages.filter((_, index) => index % pages.length === group);
    const bundles = await Promise.all(codes.map(dictionary));
    const photo = await picture(ui, 'seaside.jpg');
    const broken = new ui.win.File([photo.slice(0, 30)], 'cracked.jpg', { type:photo.type });
    select(ui, [photo, broken, await picture(ui, 'lantern.jpeg', true)]);
    await results(ui, 'ready', 'error', 'ready');
    for (const bundle of bundles) {
        if (bundle.lang === 'en') labels(ui, bundle);
        else await change(ui, bundle);
        expect(visible(ui.get('DownloadAll')) && !ui.get('DownloadAll').disabled, 'controls');
        await layout(ui, 320);
        await layout(ui, 390);
    }
    expect(!ui.win.performance.getEntriesByType('resource').some(e =>
        /^\/strings\/translated\/[a-z]{2}(-[a-z]{2})?\.json$/.test(new URL(e.name).pathname)), 'translation');
    await save(ui, ui.rows()[2], 'lantern.png', true);
}
