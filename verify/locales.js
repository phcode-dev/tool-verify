import { capture, ensure, pauseLayout, save, readPng, shown, waitFor } from './controls.js';

export async function start({ lang, path }) {
    localStorage.removeItem('phcode-language');
    const frame = document.querySelector('iframe');
    frame.width = 1120;
    frame.height = 870;
    const arrived = new Promise(done => frame.addEventListener('load', done, { once: true }));
    frame.src = path;
    await arrived;
    const win = frame.contentWindow, doc = win.document;
    const el = id => doc.getElementById(id);
    await waitFor(() => el('imageSample') && !el('imageSample').disabled &&
        doc.querySelector('button[data-lang="es"]'), 'initial');
    ensure(win.location.pathname === path && doc.documentElement.lang.toLowerCase() === lang, 'page-language');
    await doc.fonts.ready;
    const errors = [];
    for (const type of ['unhandledrejection', 'error']) win.addEventListener(type, () => errors.push(type));
    const rows = state => [...el('imageList').children].filter(row => !state || row.dataset.state === state);
    const button = (name, row = rows()[0]) => row?.querySelector('[data-action="' + name + '"]');
    async function resize(width, height) {
        frame.width = width;
        frame.height = height;
        await pauseLayout(win);
        await doc.fonts.ready;
        win.scrollTo({ top: 0, behavior: 'instant' });
        await pauseLayout(win);
        ensure(win.innerWidth === width && win.innerHeight === height, 'layout');
    }
    async function change(language) {
        const selector = [...doc.querySelectorAll('.language-selector-btn')].find(shown);
        ensure(selector, 'language-menu');
        selector.click();
        const target = doc.querySelector('.language-selector.open [data-lang="' + language + '"]');
        ensure(target, 'language-menu');
        target.click();
        await waitFor(() => doc.documentElement.lang.toLowerCase() === language, 'switch-timeout');
        await doc.fonts.ready;
        await pauseLayout(win);
    }
    return { doc, win, el, rows, button, change, resize, saved: capture(win), errors };
}

export async function labels(ui, lang) {
    const response = await fetch('/strings/translated/pages/tools/jpg-to-png/' + lang + '.json');
    ensure(response.ok, 'translation');
    const { strings } = await response.json();
    const compare = (item, key) => ensure(strings[key] && item?.textContent.trim() === strings[key], 'labels');
    compare(ui.doc.querySelector('h1'), 'TOOL_JPG_TO_PNG');
    compare(ui.el('imageChoose'), 'WEBP_CHOOSE');
    compare(ui.el('imageSample'), 'WEBP_SAMPLE');
    compare(ui.button('download'), 'WEBP_DOWNLOAD');
}

export async function example(ui, lang) {
    ui.el('imageSample').click();
    await waitFor(() => ui.rows('ready').length === 1, 'selection');
    await labels(ui, lang);
    ensure(!shown(ui.el('imageHandoff')), 'events');
    const result = await readPng(await save(ui, 'example.png'));
    ensure(result.width === 480 && result.height === 320, 'bounds');
    ensure(result.color(.2, .2).join() !== result.color(.5, .5).join(), 'preview');
}
