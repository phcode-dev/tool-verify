import { controls, expect, until } from './controls.js';

export async function openPage(frame, { lang, path }) {
    localStorage.removeItem('phcode-language');
    frame.width = 390;
    const loaded = new Promise(resolve => frame.addEventListener('load', resolve, { once: true }));
    frame.src = path;
    await loaded;
    const doc = frame.contentDocument;
    await until(() => doc.readyState === 'complete' && doc.querySelector('.language-list button[data-lang=en]') &&
        doc.querySelector('#svgEditor .cm-content') && doc.getElementById('pngPreview')?.dataset.render, 'initial');
    expect(doc.location.pathname === path && doc.documentElement.lang.toLowerCase() === lang, 'language');
    const ui = controls(frame);
    ui.empty();
    return ui;
}

export async function checkLabels({ doc, el }, { lang }) {
    const response = await fetch('/strings/translated/pages/tools/svg-to-png/' + lang + '.json');
    expect(response.ok, 'translation');
    const { strings } = await response.json();
    for (const [element, key] of [
        [doc.querySelector('main h1'), 'TOOL_SVG_TO_PNG'], [el('exampleSvg'), 'SVG_EXAMPLE'],
        [el('clearSvg'), 'SVG_CLEAR'], [el('downloadPng'), 'SVG_DOWNLOAD']
    ]) {
        expect(strings[key] && element.textContent.trim() === strings[key], 'labels');
    }
    expect(el('pngWidth').placeholder === strings.SVG_WIDTH_AUTO, 'labels');
}
