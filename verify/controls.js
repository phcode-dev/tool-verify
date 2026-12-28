export function ensure(ok, code) {
    if (!ok) throw Error(code);
}
export async function waitFor(probe, code) {
    const deadline = performance.now() + 20000;
    while (!probe()) {
        ensure(performance.now() < deadline, code);
        await new Promise(resolve => setTimeout(resolve, 25));
    }
}
export const pauseLayout = win => new Promise(done => win.requestAnimationFrame(() => win.requestAnimationFrame(done)));
export const shown = node => !!node && node.getClientRects().length > 0 && !node.hidden;

export function submit({ win, el }, files, method = 'browse') {
    const box = new win.DataTransfer();
    for (const file of files) box.items.add(file);
    if (method === 'drop') {
        const event = new win.Event('drop', { bubbles: true, cancelable: true });
        Object.defineProperty(event, 'dataTransfer', { value: box });
        el('imageDropzone').dispatchEvent(event);
    } else {
        const input = el('imageFiles');
        input.files = box.files;
        input.dispatchEvent(new win.Event('change', { bubbles: true }));
    }
}

export async function add(ui, files, method, expected = files.length) {
    submit(ui, files, method);
    // Success and error rows can finish in different turns of the event loop.
    await waitFor(() => ui.rows('ready').length === expected &&
        ui.rows().every(row => ['ready', 'error', 'cancelled'].includes(row.dataset.state)), 'selection');
    ensure(ui.el('imageFiles').value === '', 'reset');
    ensure(ui.rows('ready').every(row => shown(row.querySelector('img'))), 'preview');
}

export function capture(win) {
    const receipts = [];
    // Read the exact Blob linked by the download, without a second request.
    const outputs = new Map();
    const issue = win.URL.createObjectURL.bind(win.URL);
    const revoke = win.URL.revokeObjectURL.bind(win.URL);
    win.URL.createObjectURL = blob => {
        const url = issue(blob);
        outputs.set(url, blob);
        return url;
    };
    win.URL.revokeObjectURL = url => {
        outputs.delete(url);
        revoke(url);
    };
    const anchor = win.HTMLAnchorElement.prototype;
    const click = anchor.click;
    anchor.click = function () {
        if (!this.download || !this.href.startsWith('blob:')) return click.call(this);
        const blob = outputs.get(this.href);
        ensure(blob, 'selection');
        receipts.push({ name: this.download, bytes: blob.arrayBuffer() });
    };
    return receipts;
}

export async function save(ui, filename, button = ui.button('download')) {
    ensure(shown(button) && !button.disabled, 'controls');
    ensure(ui.saved.length === 0, 'events');
    button.click();
    await waitFor(() => ui.saved.length === 1, 'action-timeout');
    const action = ui.saved.shift();
    ensure(action.name === filename, 'labels');
    return new Uint8Array(await action.bytes);
}

// These archives store whole images uncompressed. Walk the central directory
// and read its offsets rather than searching for names in the image payload.
export async function archive(ui, ext) {
    const bytes = await save(ui, 'converted-'+ext+'s.zip', ui.el('imageDownloadAll'));
    const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
    const u16 = i => data.getUint16(i, true), u32 = i => data.getUint32(i, true);
    const last = bytes.length - 22;
    ensure(u32(last) === 0x06054b50 && u16(last + 20) === 0, 'bounds');
    let idx = u32(last + 16);
    const files = new Map();
    for (let i = 0; i < u16(last + 10); i++) {
        ensure(u32(idx) === 0x02014b50 && u16(idx + 10) === 0, 'bounds');
        const length = u16(idx + 28);
        const label = new TextDecoder().decode(bytes.slice(idx + 46, idx + 46 + length));
        const offset = u32(idx + 42);
        ensure(!files.has(label) && u32(offset) === 0x04034b50, 'labels');
        const first = offset + 30 + u16(offset + 26) + u16(offset + 28);
        const body = bytes.slice(first, first + u32(idx + 24));
        let crc = -1;
        for (const b of body) {
            crc ^= b;
            for (let bit=0; bit<8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
        }
        ensure((~crc >>> 0) === u32(idx+16) && u32(idx+20) === body.length &&
            u32(offset+14) === u32(idx+16) && u32(offset+18) === body.length, 'bounds');
        ensure(new TextDecoder().decode(bytes.slice(offset+30,offset+30+u16(offset+26)))===label,'labels');
        files.set(label, body);
        idx += 46 + length + u16(idx + 30) + u16(idx + 32);
    }
    ensure(idx === last, 'bounds');
    return files;
}
