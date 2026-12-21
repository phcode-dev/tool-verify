import { slug } from './plan.js';
import { bounds, resize, requireThat, until } from './controls.js';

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

// Identify the failing dimension using fixed case names and reason codes.
// Never print labels, document contents or browser-provided text.
export async function inspectControl(ui, { width, control }) {
    const { get, click, edit, phase, doc } = ui;
    click('AutoRun');
    edit('page', '<h1>Ginkgo</h1>');
    await phase('paused');
    await change(ui, 'ml');
    await resize(ui, width);
    if (control === 'ConsoleClose') {
        click('ConsoleTab');
        await until(() => get('Console').getClientRects().length, 'controls');
    }
    const box = get(control).getBoundingClientRect();
    requireThat(box.width >= 43.9 && box.height >= 43.9, 'bounds');
    requireThat(box.left >= -1 && box.right <= doc.documentElement.clientWidth + 1, 'overflow');
}

export async function inspect(ui, code) {
    const { get,click,edit,phase,pane,read,doc } = ui;
    const original = pane(), title = '<h1>Ginkgo</h1>';
    click('AutoRun');
    edit('page', title);
    await phase('paused');
    const tr = await change(ui, code);
    requireThat(get('Run').textContent.trim() === tr.REACT_PLAYGROUND_RUN, 'labels');
    const q = doc.querySelector('.tool-faq [data-i18n="TOOL_HTML_EDITOR_FAQ_FILE_Q"]');
    requireThat(q?.textContent.trim() === tr.TOOL_HTML_EDITOR_FAQ_FILE_Q, 'translation');
    requireThat(get('Download').getAttribute('aria-label') === tr.HTML_EDITOR_DOWNLOAD, 'labels');
    for (const width of [320,768,1101,1280]) {
        await resize(ui, width);
        for (const key of ['Run','Download','Reset','Copy']) bounds(get(key),doc);
        if (width === 320) {
            click('ConsoleTab');
            await until(() => get('Console').getClientRects().length, 'controls');
            bounds(get('ConsoleClose'),doc);
            click('ConsoleClose');
            requireThat(get('CodeTab').getAttribute('aria-selected') === 'true','controls');
        }
    }
    requireThat(!get('AutoRun').checked && pane() === original && read() === title, 'selection');
    click('Run');
    await phase('success');
    await until(() => pane().srcdoc.includes(title), 'preview');
}
