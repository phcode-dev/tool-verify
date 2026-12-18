export const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
export function expect(ok, reason) {
    if (!ok) throw Error(reason);
}
export async function until(ready, reason) {
    const end = Date.now() + 9000;
    while (!ready()) {
        expect(Date.now() < end, reason);
        await pause(20);
    }
}

export const plainName = 'cleaned-lines.txt';
export const publicSample = {
    original: 'src/app.js\nREADME.md\ndocs/guide.md\nsrc/app.js\nreadme.md\ntest/app.js\ndocs/guide.md',
    exact: 'src/app.js\nREADME.md\ndocs/guide.md\nreadme.md\ntest/app.js',
    folded: 'src/app.js\nREADME.md\ndocs/guide.md\ntest/app.js'
};

export function matchesBytes(bytes, text) {
    const expected = new TextEncoder().encode(text);
    return bytes.length === expected.length && expected.every((b, i) => b === bytes[i]);
}

export function controls(frame) {
    const win = frame.contentWindow;
    const doc = win.document;
    const get = name => doc.getElementById(name);
    const input = get('linesInput'), output = get('linesOutput'), counts = get('linesCounts');
    const file = get('linesFile'), open = get('openLines'), option = get('ignoreCase');
    const sample = get('exampleLines'), clear = get('clearLines');
    const copy = get('copyLines'), download = get('downloadLines');
    const status = () => get('linesStatus').textContent.trim();
    const visible = element => element.getClientRects().length && win.getComputedStyle(element).visibility === 'visible';
    const ui = { win, doc, get, input, output, counts, file, open, option, sample, clear, copy, download, status, visible };

    function masks() {
        for (const el of [file, input, output, counts, get('linesStatus')]) {
            expect(el.dataset.clarityMask === 'true', 'controls');
        }
    }

    function result(original, cleaned, kept, removed, folded = false) {
        const pattern = ui.words?.RDL_COUNTS ?? 'Kept {0} · Removed {1}';
        expect(input.value === original && output.value === cleaned && option.checked === folded, 'sync');
        expect(counts.textContent === pattern.replace('{0}', kept).replace('{1}', removed), 'preview');
        expect(visible(input) && !input.readOnly && visible(output) && output.readOnly && visible(counts), 'controls');
        expect(copy.disabled === !cleaned && download.disabled === !cleaned &&
            Boolean(visible(sample)) === !original && Boolean(visible(clear)) === Boolean(original) &&
            (original ? !clear.disabled : !sample.disabled), 'controls');
    }
    function empty(folded = false) {
        result('', '', 0, 0, folded);
        expect(!status(), 'reset');
    }
    function edit(text) {
        expect(visible(input) && !input.readOnly && !input.disabled, 'controls');
        input.focus({ preventScroll: true });
        input.value = text;
        input.dispatchEvent(new win.Event('input', { bubbles: true }));
    }
    function toggle() {
        const was = option.checked;
        option.labels[0].click();
        expect(option.checked !== was, 'controls');
    }

    // Let the native label activate its associated file control. Cancel the
    // system dialog and supply a browser File through the input's FileList.
    function pick(name, content) {
        expect(open.control === file && open.contains(file) && visible(open) &&
            file.type === 'file' && !file.disabled && file.accept.includes('.txt'), 'controls');
        let requested = 0;
        const capture = event => { requested++; event.preventDefault(); };
        file.addEventListener('click', capture);
        open.click();
        file.removeEventListener('click', capture);
        expect(requested === 1, 'controls');
        if (name === undefined) {
            file.dispatchEvent(new win.Event('cancel', { bubbles: true }));
            return;
        }
        const transfer = new win.DataTransfer();
        transfer.items.add(new win.File([content], name, { type: 'text/plain' }));
        file.files = transfer.files;
        expect(file.files.length === 1 && file.files[0].name === name, 'controls');
        file.dispatchEvent(new win.Event('change', { bubbles: true }));
    }
    async function read(name, content, expected, message = '') {
        pick(name, content);
        await until(() => status() === message && input.value === expected && !file.files.length, 'recovery');
    }

    const writes = [], saves = [], blobs = new Map();
    function clipboard(writer = async text => { writes.push(text); }) {
        Object.defineProperty(win.navigator, 'clipboard', {
            configurable: true, value: writer ? { writeText: writer } : undefined
        });
    }
    clipboard();
    // Intercept just the download dispatch. Preserve the browser's object URL
    // generation and pair the clicked link with its actual Blob before revocation.
    const create = win.URL.createObjectURL.bind(win.URL);
    win.URL.createObjectURL = blob => {
        const url = create(blob);
        blobs.set(url, blob);
        return url;
    };
    const click = win.HTMLAnchorElement.prototype.click;
    win.HTMLAnchorElement.prototype.click = function () {
        if (!this.hasAttribute('download')) return click.call(this);
        saves.push({ name: this.download, blob: blobs.get(this.href) });
        blobs.delete(this.href);
    };
    async function copied(text) {
        const previous = writes.length;
        expect(text && !copy.disabled, 'controls');
        copy.click();
        await pause(0);
        expect(writes.length === previous + 1 && writes[previous] === text &&
            status() === (ui.words?.TOOLS_COPIED ?? 'Copied!'), 'copy');
    }
    async function saved(text, name = plainName) {
        const previous = saves.length;
        expect(text && !download.disabled, 'controls');
        download.click();
        await pause(0);
        const entry = saves[previous];
        expect(saves.length === previous + 1 && entry.name === name && entry.blob instanceof win.Blob, 'preview');
        expect(matchesBytes(new Uint8Array(await entry.blob.arrayBuffer()), text), 'sync');
        expect(status() === (ui.words?.ALPHA_DOWNLOADED ?? 'Download started.'), 'labels');
    }
    async function both(text, name) {
        await copied(text);
        await saved(text, name);
    }
    return Object.assign(ui, { masks, result, empty, edit, toggle, pick, read, writes, saves, clipboard, copied, saved, both });
}

// The expected lines are listed explicitly. No sorting, case conversion or
// duplicate-removal code is shared with the page.
export async function sweep(ui, { entry, mode, delimiter, final }) {
    const items = ['Zürich', ' kiwi', 'α', 'kiwi', '', 'Zürich', 'Α', 'kiwi ', 'α',
        'zürich', '\tkiwi', '', '🍑', ' kiwi', 'final'];
    const exact = ['Zürich', ' kiwi', 'α', 'kiwi', '', 'Α', 'kiwi ', 'zürich', '\tkiwi', '🍑', 'final'];
    const folded = ['Zürich', ' kiwi', 'α', 'kiwi', '', 'kiwi ', '\tkiwi', '🍑', 'final'];
    const boundary = { LF: '\n', CR: '\r', CRLF: '\r\n' }[delimiter];
    const lines = (rows, separator) => rows.join(separator) + (final === 'terminated' ? separator : '');
    const raw = lines(items, boundary), normalized = lines(items, '\n');
    const insensitive = mode === 'folded';
    const answer = insensitive ? folded : exact;
    const expected = lines(answer, '\n');
    expect(boundary && ['terminated','unterminated'].includes(final) && ['exact','folded'].includes(mode), 'bounds');
    if (insensitive) ui.toggle();
    if (entry === 'file') await ui.read('Cargo.7.TXT', raw, normalized);
    else {
        expect(entry === 'paste', 'bounds');
        ui.edit(raw);
    }
    ui.result(normalized, expected, answer.length, items.length - answer.length, insensitive);
    await ui.both(expected, entry === 'file' ? 'Cargo.7_cleaned.txt' : plainName);
}
