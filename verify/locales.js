import { slug, checking } from './plan.js';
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

export async function inspect(ui, code) {
    const { doc, frame, input, name, get } = ui;
    const text = input.value, fileName = name.textContent;
    const messages = await change(ui,code);
    await doc.fonts.ready;
    const action = get(checking ? 'hvExample' : 'loadSampleBtn');
    for (const width of [320, 768, 1101, 1230]) {
        frame.width = width;
        await until(() => Math.abs(doc.documentElement.clientWidth - width) < 27, 'layout');
        const size = doc.documentElement.clientWidth;
        requireThat(doc.documentElement.scrollWidth <= size + 1, 'overflow');
        for (const button of [ui.picker.labels[0], action]) {
            const rect = button.getBoundingClientRect();
            requireThat(rect.width >= 43.9 && rect.height >= 43.9 && rect.left >= -1 && rect.right <= size+1, 'bounds');
            requireThat(button.scrollWidth <= button.clientWidth + 1, 'wrapping');
            const label = button.querySelector('span[data-i18n]') || button;
            requireThat(label.textContent.trim() === messages[label.dataset.i18n], 'labels');
        }
    }
    frame.width = 390;
    requireThat(text && input.value === text && name.textContent === fileName);
    if (checking) requireThat(get('hvList').querySelector('code')?.textContent === 'no-dup-id', 'language');
    else requireThat(get('htmlPreview').srcdoc.includes('Flora'), 'language');
}
