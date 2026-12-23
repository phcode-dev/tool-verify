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

export async function inspect(ui, code) {
    const { input, name, doc, frame, get } = ui;
    const original = input.value, before = get('hdResult').value;
    const dictionary = await change(ui, code);
    await doc.fonts.ready;
    for (const width of [320,768,961,1230]) {
        frame.width = width;
        await until(() => Math.abs(doc.documentElement.clientWidth - width) < 27, 'layout');
        const role = width > 960 ? 'region' : 'tabpanel';
        await until(() => get('hdResultPane').getAttribute('role') === role, 'layout');
        const size = doc.documentElement.clientWidth;
        requireThat(doc.documentElement.scrollWidth <= size+1,'overflow');
        for (const el of [ui.picker.labels[0],get('hdClear'),get('hdDecode').labels[0],get('hdEncode').labels[0],get('hdShowResult'),get('hdDownload')]) {
            const r = el.getBoundingClientRect();
            if (!r.width && (el.id === 'hdShowResult' ? width >= 961 : el.id === 'hdDownload' && width <= 960)) continue;
            requireThat(r.width >= 43.9 && r.height >= 43.9 && r.left >= -1 && r.right <= size+1, 'bounds');
            requireThat(el.scrollWidth <= el.clientWidth+1,'wrapping');
            const label = el.querySelector('span[data-i18n]');
            requireThat(label.textContent.trim() === dictionary[label.dataset.i18n],'labels');
        }
    }
    frame.width = 390;
    requireThat(original && input.value === original && name.textContent === 'orchard.htm');
    requireThat(before && get('hdResult').value === before && get('hdResultName').textContent === 'orchard_decoded.txt');
}
