import { pages } from './plan.js';

export function expect(ok, reason = 'sync') {
    if (!ok) throw Object.assign(Error(reason), { name: 'CheckFailed' });
}
export const tick = () => new Promise(resolve => setTimeout(resolve, 16));
export async function until(ready, reason = 'sync', limit = 9000) {
    const end = Date.now() + limit;
    while (!ready()) {
        expect(Date.now() < end, reason);
        await tick();
    }
}
export const visible = element => Boolean(element?.getClientRects().length);
export const texts = (root, selector) => [...root.querySelectorAll(selector)].map(node => node.textContent.trim());
export const equal = (a, b, reason) => expect(JSON.stringify(a) === JSON.stringify(b), reason);
export async function read(path) {
    const response = await fetch(path);
    expect(response.ok, 'navigation');
    return response.text();
}

// Discover versioned, same-origin dependencies from the snapshot.
async function asset(doc, pattern) {
    const entry = doc.querySelector('script[type=module][src*="html-to-markdown"]').src;
    const name = (await read(entry)).match(pattern)?.[0];
    expect(name, 'initial');
    return new URL(name, entry).href;
}

// Use the bundled Markdown reader in a separate thread on the saved bytes.
// Its HTML stays inert. In particular, images never enter the page.
let renderer;
export async function reopen(ui, markdown) {
    renderer ??= await asset(ui.doc, /markdown-render-worker-[\w-]+\.js/);
    const reader = new ui.win.Worker(renderer);
    try {
        const reply = await new Promise((resolve, reject) => {
            reader.onmessage = event => resolve(event.data);
            reader.onerror = reader.onmessageerror = reject;
            reader.postMessage({ markdown });
        });
        expect(typeof reply.html === 'string', 'preview');
        const template = document.createElement('template');
        template.innerHTML = reply.html;
        return template.content;
    } finally {
        reader.terminate();
    }
}

export async function openPage(page = pages[0], withoutEditor) {
    localStorage.removeItem('phcode-language');
    const frame = document.createElement('iframe');
    frame.width = 390;
    frame.height = 844;
    const loaded = new Promise(resolve => frame.addEventListener('load', resolve, { once: true }));
    frame.src = (withoutEditor ? '/outage' : '') + page.path;
    document.querySelector('iframe').replaceWith(frame);
    if (withoutEditor) {
        for (const id of [0, 4]) {
            const deadline = Date.now() + 11000;
            while (!(await fetch('/waiting/' + id)).ok) {
                expect(Date.now() < deadline, 'startup-timeout');
                await tick();
            }
            expect((await fetch('/resume/' + id)).ok, 'initial');
        }
    }
    await loaded;
    const win = frame.contentWindow, doc = win.document;
    const get = id => doc.getElementById(id);
    const input = get('html-source'), output = get('markdown-result'), status = get('conversion-status');
    const editor = () => doc.querySelector('#html-editor .cm-content');
    const result = () => doc.querySelector('#markdown-editor .cm-content');
    await until(() => doc.readyState === 'complete' && get('source-panel')?.hasAttribute('role'), 'initial');
    if (withoutEditor) {
        await until(() => win.performance.getEntriesByName(location.origin + '/outage' + page.delays[4].missing).length > 0, 'events');
        expect(visible(input) && !editor() && !result(), 'recovery');
    } else {
        await until(() => editor() && result() && doc.querySelector('button.language-option[data-lang="en"]'), 'initial');
        expect(win.location.pathname === page.path && doc.documentElement.lang.toLowerCase() === page.lang, 'language');
        expect(editor().isContentEditable && !result().isContentEditable &&
            result().getAttribute('aria-readonly') === 'true', 'controls');
    }
    function pane(name) {
        const tab = get(name + '-tab');
        if (visible(tab) && tab.getAttribute('aria-selected') === 'false') tab.click();
        expect(visible(get(name + '-panel')), 'selection');
    }
    function key(target, key, options = {}) {
        target.focus({ preventScroll: true });
        const event = new win.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...options });
        expect(!target.dispatchEvent(event), 'events');
    }
    async function edit(html) {
        pane('source');
        const apple = /Mac|iPhone|iPad/.test(win.navigator.platform);
        key(editor(), 'a', apple ? { metaKey: true } : { ctrlKey: true });
        const data = new win.DataTransfer();
        data.setData('text/plain', html);
        const paste = new win.Event('paste', { bubbles: true, cancelable: true });
        Object.defineProperty(paste, 'clipboardData', { value: data });
        expect(!editor().dispatchEvent(paste), 'events');
        await until(() => input.value === html);
    }
    function choose(name, bytes, intercept) {
        const picker = get('file');
        let opened = false;
        picker.addEventListener('click', event => { event.preventDefault(); opened = true; }, { once: true });
        get('open').click();
        expect(opened && picker.accept.includes('.htm'), 'controls');
        const files = new win.DataTransfer();
        files.items.add(new win.File([bytes], name, { type: 'text/html' }));
        picker.files = files.files;
        if (intercept) intercept(picker.files[0]);
        picker.dispatchEvent(new win.Event('change', { bubbles: true }));
    }
    function empty() {
        expect(!output.value && ['htmd-copy', 'download', 'htmd-preview-toggle'].every(id => get(id).disabled), 'reset');
    }
    async function ready(expected, limit) {
        await until(() => status.dataset.mode === 'error' || (!get('download').disabled && output.value), 'conversion-timeout', limit);
        expect(status.dataset.mode !== 'error', input.value ? 'conversion-error' : 'import-error');
        expect(!get('htmd-copy').disabled && !get('htmd-preview-toggle').disabled, 'controls');
        if (expected !== undefined) expect(output.value === expected, 'result-text');
        return output.value;
    }
    async function file(name, html, expected) {
        choose(name, html);
        await until(() => input.value === html && get('source-filename').textContent === name);
        return ready(expected);
    }
    async function error(message) {
        await until(() => status.dataset.mode === 'error' && message.test(status.textContent), 'recovery');
        expect(visible(status), 'recovery');
    }

    // Capture only the detached download link during this button click.
    // Match its object URL to the exact Blob the browser would save.
    async function save(name, expected = output.value) {
        pane('result');
        expect(expected && output.value === expected && !get('download').disabled, 'download-state');
        const urls = new Map(), downloads = [];
        const create = win.URL.createObjectURL, anchors = win.HTMLAnchorElement.prototype;
        const click = anchors.click;
        try {
            win.URL.createObjectURL = function (blob) {
                const url = create.call(this, blob);
                urls.set(url, blob);
                return url;
            };
            anchors.click = function () {
                if (!this.download) return click.call(this);
                downloads.push({ name: this.download, data: urls.get(this.href) });
            };
            get('download').click();
        } finally {
            win.URL.createObjectURL = create;
            anchors.click = click;
        }
        expect(downloads.length === 1 && downloads[0].name === name &&
            get('result-filename').textContent === name, 'labels');
        const blob = downloads[0].data;
        expect(blob?.type.startsWith('text/markdown'), 'download-type');
        const bytes = await blob.arrayBuffer();
        const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
        expect(text === expected, 'download-bytes');
        return text;
    }
    async function copy(expected) {
        pane('result');
        const writes = [];
        Object.defineProperty(win.navigator, 'clipboard', { configurable: true,
            value: { async writeText(value) { writes.push(value); } } });
        get('htmd-copy').click();
        await until(() => get('htmd-copy').classList.contains('is-copied'), 'copy');
        equal(writes, [expected], 'copy');
    }
    async function preview() {
        pane('result');
        const article = get('htmd-preview'), toggle = get('htmd-preview-toggle');
        if (article.hidden) toggle.click();
        await until(() => article.childElementCount && !article.querySelector('[role="status"]'), 'preview');
        expect(visible(article) && toggle.getAttribute('aria-pressed') === 'true' &&
            !visible(get('htmd-source-view')), 'preview');
        return article;
    }
    return { doc, win, get, input, output, editor, result, status, pane, key, edit, choose, empty, ready,
        file, error, save, copy, preview };
}

export async function convert(ui, { via, kind }) {
    const [html, markdown] = {
        title: ['<h3>Trail markers</h3>', '### Trail markers'],
        path: ['<p>View the <a href="../walks/oak.md">oak loop</a>.</p>', 'View the [oak loop](../walks/oak.md).']
    }[kind];
    const stem = via === 'compose' ? 'document' : 'forest.' + kind;
    if (via === 'compose') await ui.edit(html);
    else await ui.file(stem + '.' + via, html, markdown);
    await ui.ready(markdown);
    await ui.save(stem + '.md', markdown);
    equal(texts(ui.result(), '.cm-line'), [markdown]);
}
