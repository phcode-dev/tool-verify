import { requireThat as ok, until } from './controls.js';
import { visit, ready, rendered } from './entry.js';
import { change } from './locales.js';
import { pages } from './plan.js';

const green = '<h1>Flora</h1>';
const second = '<h1>Spring</h1>';
const draw = async (ui,text) => {
    await rendered(ui,text);
    ok(ui.get('htmlPreview').getAttribute('sandbox') === '', 'preview');
};
function view(ui) {
    const stub = ui.doc.createElement('template');
    stub.innerHTML = ui.get('htmlPreview').srcdoc;
    return stub.content;
}
function adjust(ui, value) {
    const node = ui.get('previewWidthSelect');
    node.value = value;
    node.dispatchEvent(new ui.win.Event('change',{ bubbles:true }));
}
export async function task(ui,item) {
    const { doc, win, frame, input, type, get, click, load, name } = ui;
    const pane = get('htmlPreview');
    const id = item.id;
    if (id === 'pause-first') {
        const toggle = get('livePreviewToggle');
        ok(toggle.checked && !input.value, 'initial');
        click('livePreviewToggle');
        await change(ui, 'fr');
        ok(!toggle.checked && !input.value, 'navigation');
        const draft = '<p>Sea glass</p>';
        type(draft);
        await new Promise(resolve => setTimeout(resolve, 700));
        ok(input.value === draft && !pane.srcdoc.includes('Sea glass'), 'preview');
        click('previewTab');
        click('refreshPreviewBtn');
        await draw(ui, 'Sea glass');
        ok(!toggle.checked && view(ui).querySelector('p')?.textContent === 'Sea glass', 'preview');
        return ui.download('downloadHtmlBtn', 'phoenix-html-preview.html', draft);
    }
    if (item.kind) {
        const part = '<p style="font-size:19px">Warm day</p>';
        const text = item.wrap === 'page' ? '<!doctype html><html><head><title>Forest</title></head><body>'+part+'</body></html>' : part;
        if (item.kind === 'step') click('livePreviewToggle');
        if (item.method === 'open') load(text);
        else type(text);
        await until(() => input.value === text);
        ok(name.textContent === (item.method === 'open' ? 'blue.html' : 'phoenix-html-preview.html'));
        if (item.kind === 'step') {
            ok(!pane.srcdoc.includes('Warm day') && !get('livePreviewToggle').checked);
            click('previewTab');
            click('refreshPreviewBtn');
        }
        await draw(ui,'Warm day');
        const node = view(ui).querySelector('p');
        ok(node?.textContent === 'Warm day' && node.style.fontSize === '19px','css');
        return;
    }
    if (id === 'untouched') {
        const page = pages.find(p => p.lang === 'fr');
        await until(() => doc.querySelector('.language-option[data-lang=fr]'));
        doc.querySelector('.language-option[data-lang=fr]').click();
        const fresh = await ready(frame,doc,page);
        ok(!fresh.input.value);
        fresh.type(green);
        return draw(fresh,'Flora');
    }
    if (id === 'wide-line') {
        click('livePreviewToggle');
        const big = '<b>'+'a'.repeat(1999993)+'</b>';
        const style = () => win.getComputedStyle(input).whiteSpace;
        load(big,'large.html');
        await until(() => input.value.length === big.length);
        ok(input.value === big && style() === 'pre' && name.textContent === 'large.html');
        ok(input.selectionStart === 0 && input.selectionEnd === 0 && input.scrollLeft === 0 && input.scrollTop === 0);
        load(green);
        await until(() => input.value === green);
        return ok(style() === 'pre-wrap' && name.textContent === 'blue.html','wrapping');
    }
    if (id === 'late-file') {
        for (const edit of [second,'']) {
            type(green);
            const file = ui.data('<h1>Past</h1>');
            const drop = new win.DragEvent('drop',{ bubbles:true, cancelable:true, dataTransfer:file });
            ok(!doc.querySelector('.html-viewer-panel').dispatchEvent(drop),'events');
            if (edit) type(edit);
            else click('clearBtn');
            await file.files[0].arrayBuffer();
            await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            ok(input.value === edit && name.textContent !== 'blue.html');
        }
        return;
    }
    if (id === 'anchors') {
        type('<a href="https://example.test/path">Path</a><a href="#map">Map</a><p id="map">Hill</p>');
        await draw(ui,'Hill');
        for (const allow of [false,true]) {
            if (allow) {
                click('allowExternalToggle');
                await until(() => pane.srcdoc.includes('frame-src https:'));
            }
            const [external,local] = view(ui).querySelectorAll('a');
            ok(!external.hasAttribute('href') && external.getAttribute('aria-disabled') === 'true');
            ok(local.getAttribute('href') === '#map');
        }
        return;
    }
    if (id === 'scripts') {
        let events = 0;
        win.addEventListener('message', e => {
            if (e.source === pane.contentWindow && e.data === 'leaf-demo') events++;
        });
        type('<p>Leaves</p><script>parent.postMessage("leaf-demo","*")</script>');
        await draw(ui,'Leaves');
        ok(get('allowScriptsToggle').disabled && !events);
        click('allowExternalToggle');
        ok(!get('allowScriptsToggle').disabled && !events);
        click('allowScriptsToggle');
        await until(() => events > 0,'events');
        ok(pane.getAttribute('sandbox') === 'allow-scripts');
        const text = input.value;
        click('allowExternalToggle');
        await until(() => pane.getAttribute('sandbox') === '');
        ok(!get('allowScriptsToggle').checked && get('allowScriptsToggle').disabled && input.value === text);
        return;
    }
    load(green);
    await draw(ui,'Flora');
    if (id === 'translate') {
        type(second);
        await draw(ui,'Spring');
        for (const lang of ['ar','es']) {
            await change(ui,lang);
            ok(input.value === second && name.textContent === 'blue.html');
            await draw(ui,'Spring');
        }
        return ui.download('downloadHtmlBtn','blue.html',second);
    }
    if (id === 'undo') {
        click('clearBtn');
        ok(!input.value);
        await change(ui,'es');
        click('undoClearBtn');
        ok(input.value === green && name.textContent === 'blue.html');
        return draw(ui,'Flora');
    }
    if (id === 'encoding') {
        for (const bytes of [[128,255,60],[0,60,0,62]]) {
            load(new Uint8Array(bytes),'bad.html');
            await until(() => get('fileError').textContent.includes('UTF-8'));
            ok(input.value === green && name.textContent === 'blue.html');
            await draw(ui,'Flora');
            load(green);
            await until(() => !get('fileError').classList.contains('visible'));
        }
        return;
    }
    ok(id === 'viewport');
    click('previewTab');
    for (const width of ['768','390']) {
        adjust(ui,width);
        await until(() => pane.style.width === width+'px', 'layout');
        ok(input.value === green && name.textContent === 'blue.html');
        await draw(ui,'Flora');
    }
}
