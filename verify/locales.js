import { assert, until, open } from './controls.js';
import { pages, slug } from './plan.js';

export async function idle(frame) {
    const ui = await open(frame);
    const dest = pages.find(page => page.lang === 'fr');
    ui.click(ui.lang('fr'));
    await until(() => frame.contentDocument !== ui.doc && frame.contentDocument?.location.pathname === dest.path &&
        frame.contentDocument.readyState === 'complete', 'navigation');
    assert(frame.contentDocument.documentElement.lang === 'fr', 'language');
}
export async function labels(ui, code, selector) {
    const { doc, change, find, frame } = ui;
    const response = await fetch('/strings/translated/pages/tools/' + slug + '/' + code + '.json');
    assert(response.ok, 'translation');
    const { dir, strings } = await response.json();
    await change(code);
    await until(() => doc.documentElement.dir === dir && find('main h1').textContent.trim() === strings[find('main h1').dataset.i18n], 'labels');
    const labels = doc.querySelectorAll('.privacy-badge [data-i18n$="_PRIVACY"], .tool-faq summary [data-i18n]');
    assert(labels.length >= 2, 'labels');
    for (const node of labels) {
        const expected = strings[node.dataset.i18n];
        assert(expected?.trim() && node.textContent.trim() === expected, 'translation');
    }
    for (const detail of doc.querySelectorAll('.tool-help details')) {
        const head = detail.querySelector('summary');
        if (!detail.open) head.click();
        assert(detail.open && detail.textContent.trim().length > head.textContent.trim().length, 'events');
        head.click();
    }
    await doc.fonts.ready;
    await fit(ui, selector);
}

export async function fit({ doc, frame }, selector, required=false) {
    assert(doc.querySelector(selector), 'controls');
    for (const width of [320, 768, 1164]) {
        frame.width = width;
        await new Promise(resolve => requestAnimationFrame(resolve));
        const size = doc.documentElement.clientWidth;
        assert(Math.abs(size - width) <= 25 && doc.documentElement.scrollWidth <= size + 1, 'overflow');
        for (const el of doc.querySelectorAll(selector)) {
            const rect = el.getBoundingClientRect();
            if (!required && !rect.height && !rect.width) continue;
            assert(rect.width >= 43.9 && rect.height >= 43.9 && rect.left >= -1 && rect.right <= size+1, 'bounds');
            if (el.matches('[role="tab"]')) {
                const text = el.firstChild;
                assert(text?.nodeType === 3, 'labels');
                for (const word of text.data.matchAll(/[\p{Script=Greek}\p{Script=Cyrillic}\p{Script=Latin}]{2,}/gu)) {
                    const measure = doc.createRange();
                    measure.setStart(text, word.index);
                    measure.setEnd(text, word.index + word[0].length);
                    const letters = [...measure.getClientRects()].filter(box => box.width > 0);
                    assert(letters.length && letters.every(box => Math.abs(box.top - letters[0].top) <= 1), 'split-word');
                }
            }
            const bar = el.closest('.tool-toolbar')?.getBoundingClientRect();
            if (bar) assert(rect.left >= bar.left - 1 && rect.right <= bar.right + 1,'toolbar');
            if (el.tagName === 'BUTTON') assert(el.scrollWidth <= el.clientWidth+1, 'wrapping');
        }
    }
    frame.width = 390;
}
