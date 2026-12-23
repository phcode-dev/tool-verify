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

export const plainName = 'alphabetized-list.txt';
export const publicSample = {
    input: 'Room 10\nStudio B\nRoom 2\nAtrium\nStudio A\nRoom 1\nLibrary',
    up: 'Atrium\nLibrary\nRoom 1\nRoom 2\nRoom 10\nStudio A\nStudio B',
    down: 'Studio B\nStudio A\nRoom 10\nRoom 2\nRoom 1\nLibrary\nAtrium'
};

export function matchesBytes(bytes, text) {
    const expected = new TextEncoder().encode(text);
    return bytes.length === expected.length && expected.every((b, i) => b === bytes[i]);
}

export function controls(frame) {
    const win = frame.contentWindow;
    const doc = win.document;
    const get = name => doc.getElementById(name);
    const input = get('sortInput'), output = get('sortOutput');
    const file = get('sortFile'), open = get('sortOpen'), option = get('sortOrder');
    const sample = get('sortExample'), clear = get('sortClear');
    const copy = get('sortCopy'), download = get('sortDownload');
    const status = () => get('sortStatus').textContent.trim();
    const visible = element => element.getClientRects().length && win.getComputedStyle(element).visibility === 'visible';
    const ui = { win, doc, get, input, output, file, open, option, sample, clear, copy, download, status, visible };

    function masks() {
        for (const el of [file, input, output, get('sortStatus')]) {
            expect(el.dataset.clarityMask === 'true', 'controls');
        }
    }

    function result(source, sorted, order = 'asc') {
        expect(input.value === source && output.value === sorted && option.value === order, 'sync');
        expect(visible(input) && !input.readOnly && visible(output) && output.readOnly, 'controls');
        expect(copy.disabled === !sorted && download.disabled === !sorted &&
            clear.disabled === !source && !sample.disabled, 'controls');
    }
    function empty(order) {
        result('', '', order);
        expect(!status(), 'reset');
    }
    function edit(text) {
        expect(visible(input) && !input.readOnly && !input.disabled, 'controls');
        input.focus({ preventScroll: true });
        input.value = text;
        input.dispatchEvent(new win.Event('input', { bubbles: true }));
    }
    function toggle() {
        option.value = option.value === 'asc' ? 'desc' : 'asc';
        option.dispatchEvent(new win.Event('change', { bubbles: true }));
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
            status() === (ui.words?.ALPHA_COPIED ?? 'Sorted list copied.'), 'copy');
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

// The input includes a gap and two equal labels. State the order explicitly
// so the check does not use the implementation's collation algorithm.
export async function sweep(ui, { source, direction, lineBreak, digits }) {
    const width = digits === 'extended' ? 254 : 1;
    const high = 'Gate 1' + '0'.repeat(width);
    const low = 'Gate ' + '9'.repeat(width);
    const first = 'Gate 2', second = 'gate 02';
    const sep = { LF: '\n', CR: '\r', CRLF: '\r\n' }[lineBreak];
    const values = [high, '', first, low, '  ', second, high, ''];
    const raw = values.join(sep);
    const input = values.join('\n');
    const output = (direction === 'asc' ? [first, second, low, high, high] :
        [high, high, low, first, second]).join('\n');
    if (direction === 'desc') ui.toggle();
    if (source === 'file') await ui.read('Gate.1.TXT', raw, input);
    else ui.edit(raw);
    ui.result(input, output, direction);
    await ui.both(output, source === 'file' ? 'Gate.1_sorted.txt' : plainName);
}
