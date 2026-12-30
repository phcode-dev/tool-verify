import { sample, compare, finish, picture } from './entry.js';
import { slug } from './plan.js';
import { requireThat, until } from './controls.js';

export async function change(ui, code) {
    const root = ui.doc.documentElement;
    const item = '.language-option[data-lang="' + code + '"]';
    await until(() => ui.doc.querySelector(item), 'language-menu');
    ui.doc.querySelector(item).click();
    const r = await fetch('/strings/translated/pages/tools/'+slug+'/'+code+'.json');
    requireThat(r.ok, 'translation');
    const { strings, dir } = await r.json();
    const title = ui.doc.querySelector('main h1');
    await until(() => root.lang.toLowerCase() === code && root.dir === dir &&
        title.textContent.trim() === strings[title.dataset.i18n], 'active-language');
    requireThat(ui.frame.contentDocument === ui.doc, 'navigation');
    return strings;
}

export async function sizes(ui) {
    const { frame, doc, get, win } = ui;
    for (const width of [320, 820, 821, 1280, 390]) {
        frame.width = width;
        await until(() => Math.abs(doc.documentElement.clientWidth - width) < 26, 'layout');
        await doc.fonts.ready;
        await new Promise(resolve => win.requestAnimationFrame(resolve));
        const view = doc.documentElement.clientWidth;
        requireThat(doc.documentElement.scrollWidth <= view + 1, 'overflow');
        for (const el of [ui.picker.labels[0], get('htCopy'), get('htDownload'), get('htSeparator'), get('htClear')]) {
            const rect = el.getBoundingClientRect();
            requireThat(rect.width >= 43.9 && rect.height >= 43.9 && rect.left >= -1 && rect.right <= view + 1, 'bounds');
            // A transparent file input can have a larger internal scroll area in WebKit.
            // The translated label and icon must both fit inside the touch target.
            if (el === ui.picker.labels[0]) {
                for (const child of el.querySelectorAll('i,span[data-i18n]')) {
                    const range = doc.createRange();
                    range.selectNodeContents(child);
                    const pieces = child.tagName === 'I' ? child.getClientRects() : range.getClientRects();
                    requireThat(pieces.length > 0 && Array.from(pieces).every(r =>
                        r.left >= rect.left - 1 && r.right <= rect.right + 1 &&
                        r.top >= rect.top - 1 && r.bottom <= rect.bottom + 1), 'wrapping');
                }
                const file = ui.picker.getBoundingClientRect();
                requireThat(file.width >= rect.width - 3 && file.height >= rect.height - 3, 'bounds');
            } else if (el.tagName !== 'SELECT') requireThat(el.scrollWidth <= el.clientWidth + 1, 'wrapping');
            else {
                const style = win.getComputedStyle(el);
                const canvas = doc.createElement('canvas').getContext('2d');
                canvas.font = style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily;
                const labels = Array.from(el.options, option => canvas.measureText(option.label).width);
                const space = el.clientWidth - parseFloat(style.paddingInlineStart) - parseFloat(style.paddingInlineEnd);
                requireThat(style.whiteSpace === 'nowrap' && Math.max(...labels) + 16 <= space + 1, 'wrapping');
            }
        }
    }
}
export async function inspect(ui, code) {
    const { input, name, get, type, save } = ui;
    ui.load(sample, 'tones.csv');
    await finish(ui);
    get('htCaption').value = 'Tints';
    get('htCaption').dispatchEvent(new ui.win.Event('input', { bubbles:true }));
    await finish(ui);
    await picture(ui);
    const messages = await change(ui, code);
    requireThat(!get('htCode').hidden && get('htCaption').value === 'Tints');
    requireThat(input.value === sample && name.textContent === 'tones.csv', 'selection');
    for (const id of ['htDownload','htCopy']) {
        const label = get(id).querySelector('[data-i18n]');
        requireThat(label.textContent.trim() === messages[label.dataset.i18n], 'labels');
    }
    requireThat(input.placeholder === messages[input.dataset.i18nPlaceholder], 'translation');
    await sizes(ui);
    type('Tints,Rating\nYellow');
    const issue = messages[get('htMessage-width').dataset.i18n];
    requireThat(issue.includes('{row}'), 'translation');
    await until(() => get('htError').textContent === issue.replace('{row}', '2'), 'translation');
    requireThat(get('htDownload').disabled, 'controls');
    type(sample);
    await finish(ui);
    const { saved } = await save('tones_table.html');
    compare(saved);
    requireThat(saved.querySelector('caption')?.textContent === 'Tints');
}
