import { pages, slug, textMode } from './plan.js';
import { checkValue, waitFor } from './controls.js';
import { visit } from './entry.js';

export const visitor = textMode ? ['Sail', 'U2FpbA=='] : ['Ca + Fe', 'Ca%20%2B%20Fe'];
export async function idle(frame) {
    const ui = await visit(frame);
    const page = pages.find(route => route.lang === 'fr');
    const french = ui.doc.querySelector('.language-option[data-lang=fr]');
    checkValue(french, 'language-menu');
    french.click();
    await waitFor(() => frame.contentDocument !== ui.doc && frame.contentDocument?.location.pathname === page.path &&
        frame.contentDocument.documentElement.lang === 'fr', 'navigation');
    const frenchUI = await visit(frame,page);
    frenchUI.run(visitor);
}

async function measure(ui) {
    const { doc, frame, left, right } = ui;
    for (const width of [320, 768, 1164]) {
        frame.width = width;
        await new Promise(resolve => requestAnimationFrame(resolve));
        const size = doc.documentElement.clientWidth;
        checkValue(Math.abs(size - width) <= 25 && doc.documentElement.scrollWidth <= size+1, 'overflow');
        for (const node of [...doc.querySelectorAll('main button[id]'), left, right]) {
            const rect = node.getBoundingClientRect();
            if (!rect.width && !rect.height) continue;
            checkValue(rect.width >= 43.9 && rect.height >= 43.9 && rect.left >= -1 && rect.right <= size+1, 'bounds');
            checkValue(node.scrollWidth <= node.clientWidth + 1, 'wrapping');
        }
    }
    frame.width = 390;
}

export async function switchActive(ui, code) {
    const { doc, left, right } = ui;
    ui.run(visitor);
    if (textMode) ui.write(right, 'U2FuZA==');
    const original = [left.value, right.value];
    const file = await fetch('/strings/translated/pages/tools/'+slug+'/'+code+'.json');
    checkValue(file.ok, 'translation');
    const { strings, dir } = await file.json();
    await ui.language(code);
    await waitFor(() => doc.documentElement.dir === dir &&
        doc.querySelector('main h1').textContent.trim() === strings[doc.querySelector('main h1').dataset.i18n], 'labels');
    checkValue(left.value === original[0] && right.value === original[1], 'active-language');
    const labels = doc.querySelectorAll('.privacy-badge [data-i18n$="_PRIVACY"], .tool-faq summary [data-i18n]');
    checkValue(labels.length >= 2, 'labels');
    for (const node of labels) {
        const expected = strings[node.dataset.i18n];
        checkValue(expected?.trim() && expected === node.textContent.trim(), 'translation');
    }
    for (const item of doc.querySelectorAll('.tool-help details')) {
        const summary = item.querySelector('summary');
        if (!item.open) summary.click();
        checkValue(item.open && item.textContent.trim().length > summary.textContent.trim().length, 'events');
        summary.click();
    }
    await measure(ui);
    ui.run(visitor, true);
}
