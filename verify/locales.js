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
    const { input, name, doc, frame, get, image, save }=ui;
    const original=input.value, pixels=image.src, filename=name.textContent;
    const sizes=[get('pngWidth').value, get('pngHeight').value];
    const labels=await change(ui, code);
    await doc.fonts.ready;
    for (const width of [320,390,768,1024,1380]) {
        frame.width=width;
        await until(()=>Math.abs(doc.documentElement.clientWidth-width)<26,'layout');
        const available=doc.documentElement.clientWidth;
        requireThat(doc.documentElement.scrollWidth<=available+1,'overflow');
        for (const name of ['Open','Clear','Example','Phone','Wide','Download','Width','Height']) {
            const el=get('png'+name), rect=el.getBoundingClientRect();
            requireThat(rect.width>=43.9 && rect.height>=43.9 && rect.left>=-1 && rect.right<=available+1,'bounds');
            if (el.localName==='input') continue;
            requireThat(el.scrollWidth<=el.clientWidth+1 && el.scrollHeight<=el.clientHeight+1,'wrapping');
            const label=el.querySelector('span[data-i18n]') || el;
            requireThat(label.textContent.trim()===labels[label.dataset.i18n],'labels');
        }
    }
    frame.width=390;
    requireThat(filename && filename===name.textContent && original && input.value===original);
    requireThat(!save.disabled && image.src===pixels && !image.hidden);
    requireThat(get('pngWidth').value===sizes[0] && get('pngHeight').value===sizes[1]);
    requireThat(ui.note.textContent.trim()===labels.TOOL_HTML_TO_PNG_READY,'labels');
}
