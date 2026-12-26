import { bundles } from './plan.js';
import { controls, expect, until } from './controls.js';

const option = (doc, code) => doc.querySelector('button.language-option[data-lang="' + code + '"]');
const heading = doc => doc.querySelector('main h1').textContent.trim();

export async function translated(ui, code) {
    const { win, doc } = ui;
    const response = await fetch(bundles + code + '.json');
    expect(response.ok, 'translation');
    const { lang, dir, strings } = await response.json();
    expect(lang.toLowerCase() === code && strings.TOOL_FIND_AND_REPLACE, 'translation');
    await until(() => doc.documentElement.lang.toLowerCase() === code &&
        option(doc, code)?.classList.contains('active') && heading(doc) === strings.TOOL_FIND_AND_REPLACE, 'language');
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
    const toggle = [...doc.querySelectorAll('button.language-selector-btn')].find(el => el.getClientRects().length);
    expect(toggle, 'controls');
    toggle.click();
    const target = doc.querySelector('.language-selector.open button.language-option[data-lang="' + code + '"]');
    expect(target && target.getClientRects().length, 'language');
    target.click();
    await translated(ui, code);
    expect(win.document === doc && win.location.pathname === path, 'navigation');
}
