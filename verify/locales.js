import { capture, ensure, pauseLayout, shown, waitFor } from './controls.js';

export async function start({ lang, path }, width=1120, height=870) {
    localStorage.removeItem('phcode-language');
    const frame = document.querySelector('iframe');
    frame.width = width;
    frame.height = height;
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
    const name=ui.win.location.pathname.split('/').pop().slice(0,-5);
    const response=await fetch('/strings/translated/pages/tools/'+name+'/'+lang+'.json');
    ensure(response.ok, 'translation');
    const {strings}=await response.json();
    for(const node of [ui.doc.querySelector('h1'), ui.el('imageChoose'), ui.el('imageSample'), ui.button('download')]) {
        const key=node?.dataset.i18n || node?.querySelector('[data-i18n]')?.dataset.i18n;
        ensure(strings[key] && node.textContent.trim()===strings[key], 'labels');
    }
}
