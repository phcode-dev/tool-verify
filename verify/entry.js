import { pages, checking } from './plan.js';
import { uiFor, requireThat, until } from './controls.js';

export async function visit(frame, page = pages[0], before) {
    localStorage.removeItem('phcode-language');
    localStorage.removeItem('phoenix-html-viewer-preview:v1');
    const old = frame.contentDocument;
    frame.width = 390;
    frame.height = 840;
    frame.src = page.path;
    return ready(frame, old, page, before);
}
export async function ready(frame, old, page, before) {
    await until(() => {
        const doc = frame.contentDocument;
        return doc && doc !== old && doc.location.pathname === page.path &&
            doc.querySelector('footer') && doc.getElementById(checking ? 'hvClear' : 'clearBtn');
    }, 'navigation');
    const ui = uiFor(frame);
    if (before) await before(ui);
    await until(() => ui.doc.readyState === 'complete' &&
        !ui.get(checking ? 'hvExample' : 'loadSampleBtn').disabled, 'load-timeout');
    requireThat(ui.doc.documentElement.lang.toLowerCase() === page.lang &&
        ui.doc.querySelector('[rel=canonical]').href === 'https://phcode.dev'+(page.canonical || page.path), 'page-language');
    return ui;
}
export const waitSlot = i => until(async () => (await fetch('/waiting/'+i)).ok, 'startup-timeout');
export async function release(i) {
    requireThat((await fetch('/resume/'+i)).ok, 'events');
}
export function state(ui, name) {
    return until(() => ui.get('hvPanel').dataset.state === name, 'preview');
}
export function rendered(ui, token) {
    return until(() => ui.get('htmlPreview').srcdoc.includes(token) &&
        !ui.get('previewViewport').hidden && !ui.get('phoenixEditorBtn').hidden, 'preview');
}
export async function opening(frame, item) {
    const picked = checking ? '<p id="r">Red</p><p id="r">Rose</p>' : '<p>Lake view</p>';
    const typed = '<p>Hillside</p>';
    const { order, index } = item;
    const lastFile = order === 'file' || order === 'edit-file';
    const erased = order === 'file-erase';
    const data = lastFile ? picked : erased ? '' : typed;
    const first = pages[0];
    const page = checking && index === 0 ? { ...first, path: '/outage'+first.path, canonical: first.path } : first;
    const ui = await visit(frame, page, async api => {
        await waitSlot(index);
        try {
            // Firefox can finish parsing before the styles controlling the tap target arrive.
            await until(() => [...api.doc.querySelectorAll('link[rel=stylesheet]')].every(link => link.sheet), 'load-timeout');
            requireThat(api.get(checking ? 'hvExample' : 'loadSampleBtn').disabled, 'controls');
            requireThat(api.picker.labels[0]?.getBoundingClientRect().height >= 44, 'bounds');
            if (order.startsWith('file')) api.load(picked, 'Hill.HTM');
            if (order !== 'file') api.type(typed);
            if (erased) api.type('');
            if (order === 'edit-file') api.load(picked, 'Hill.HTM');
            requireThat(api.picker.files.length === Number(lastFile), 'selection');
        } finally { await release(index); }
        if (checking && index === 0) {
            for (const slot of [5, 6]) { await waitSlot(slot); await release(slot); }
        }
    });
    if (checking) {
        await state(ui, index === 0 ? 'Failed' : erased ? 'Ready' : lastFile ? 'Findings' : 'Clean');
        if (index) await until(() => ui.doc.querySelector('.cm-content'));
    } else if (!erased) await rendered(ui, data);
    await until(() => ui.input.value === data);
    requireThat((ui.name.textContent === 'Hill.HTM') === lastFile, 'labels');
    if (erased) requireThat(ui.get(checking ? 'hvDownload' : 'downloadHtmlBtn').disabled, 'controls');
    return ui;
}
