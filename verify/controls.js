export function expect(ok, reason) {
    if (!ok) throw Error(reason);
}
export async function until(ready, reason) {
    const end = Date.now() + 9000;
    while (!ready()) {
        expect(Date.now() < end, reason);
        await new Promise(resolve => setTimeout(resolve, 20));
    }
}

export function controls(frame) {
    const win = frame.contentWindow, doc = win.document;
    const get = name => doc.getElementById('image' + name);
    const rows = () => [...get('List').children];
    // Keep the real object URLs and observe which Blob the download link uses.
    // The loopback server disallows fetch() to blob: URLs.
    const blobs = new Map();
    const create = win.URL.createObjectURL.bind(win.URL);
    win.URL.createObjectURL = blob => {
        const url = create(blob);
        blobs.set(url, blob);
        return url;
    };
    return { win, doc, get, rows, blobs };
}

export const action = (row, name) => row.querySelector('[data-action="' + name + '"]');
export const visible = node => Boolean(node?.getClientRects().length);

export function select(ui, files, drop = false) {
    const { win, get } = ui;
    const transfer = new win.DataTransfer();
    for (const file of files) transfer.items.add(file);
    if (drop) {
        for (const type of ['dragover', 'drop']) {
            const event = new win.Event(type, { bubbles:true, cancelable:true });
            Object.defineProperty(event, 'dataTransfer', { value: transfer });
            expect(!get('Dropzone').dispatchEvent(event), 'events');
        }
        return;
    }
    const input = get('Files');
    expect(input.multiple && !input.disabled && visible(get('Choose')), 'controls');
    let requested = 0;
    const intercept = event => { event.preventDefault(); requested++; };
    input.addEventListener('click', intercept);
    get('Choose').click();
    input.removeEventListener('click', intercept);
    expect(requested === 1, 'events');
    input.files = transfer.files;
    input.dispatchEvent(new win.Event('change', { bubbles:true }));
    expect(!input.files.length, 'selection');
}

export async function results(ui, ...states) {
    // Retrying cannot change a rejected file's dimensions or size.
    const expected = states.map(s => s === 'rejected' ? 'error' : s);
    await until(() => {
        const list = ui.rows();
        return list.length === expected.length && list.every((row, i) => row.dataset.state === expected[i]);
    }, 'sync');
    const rows = ui.rows();
    for (const [i,row] of rows.entries()) {
        const ready = row.dataset.state === 'ready';
        const button = action(row, 'download');
        expect(visible(row) && visible(action(row, 'remove')) && button.disabled !== ready &&
            visible(button) === ready && visible(action(row, 'retry')) === (!ready && states[i] !== 'rejected'), 'controls');
        if (ready) {
            const img = row.querySelector('img');
            await until(() => visible(img) && img.complete && img.naturalWidth && img.naturalHeight, 'preview');
        }
    }
    return rows;
}

export async function download({ doc, blobs }, button, name) {
    expect(visible(button) && !button.disabled, 'controls');
    const links = [];
    const observe = event => {
        const link = event.target.closest('a[download]');
        if (!link) return;
        event.preventDefault();
        links.push({ name:link.download, blob:blobs.get(link.href) });
    };
    doc.addEventListener('click', observe, true);
    try {
        button.click();
        await until(() => links.length, 'events');
        const { name:actual, blob } = links[0];
        expect(links.length === 1 && actual === name && blob?.size > 0, 'selection');
        expect(blob.type === (name.endsWith('.zip') ? 'application/zip' : 'image/png'), 'preview');
        return new Uint8Array(await blob.arrayBuffer());
    } finally {
        doc.removeEventListener('click', observe, true);
    }
}

export async function pixels(bytes) {
    expect([137,80,78,71,13,10,26,10].every((byte,i) => bytes[i] === byte), 'preview');
    const image = new Image();
    image.src = URL.createObjectURL(new Blob([bytes], { type:'image/png' }));
    try {
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(image, 0, 0);
        return ctx.getImageData(0, 0, canvas.width, canvas.height);
    } finally {
        URL.revokeObjectURL(image.src);
    }
}

// Distinct shapes and colours let each check detect a swapped or stale output.
const bands = [[31, 146, 178], [220, 104, 24]];
export async function picture({ win, doc }, name, alternate = false) {
    const canvas = doc.createElement('canvas');
    canvas.width = alternate ? 28 : 44;
    canvas.height = alternate ? 36 : 19;
    const ctx = canvas.getContext('2d');
    for (const i of [0, 1]) {
        ctx.fillStyle = 'rgb(' + bands[alternate ? 1 - i : i].join(',') + ')';
        ctx.fillRect(i * canvas.width / 2, 0, canvas.width / 2, canvas.height);
    }
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.94));
    expect(blob?.type === 'image/jpeg', 'initial');
    return new win.File([blob], name, { type:blob.type });
}

export async function verifyPicture(bytes, alternate = false) {
    const { width, height, data } = await pixels(bytes);
    expect(width === (alternate ? 28 : 44) && height === (alternate ? 36 : 19), 'bounds');
    for (const i of [0, 1]) {
        const p = 4 * (Math.floor(height / 2) * width + (i ? width - 5 : 4));
        const rgb = bands[alternate ? 1 - i : i];
        expect(data[p + 3] === 255 && rgb.every((v,c) => Math.abs(data[p + c] - v) <= 10), 'preview');
    }
}

export async function save(ui, row, name, alternate = false) {
    const bytes = await download(ui, action(row, 'download'), name);
    await verifyPicture(bytes, alternate);
    return bytes;
}

export async function example(ui) {
    const { get } = ui;
    expect(visible(get('Sample')) && !get('Sample').disabled, 'initial');
    get('Sample').click();
    const [row] = await results(ui, 'ready');
    const { data, width, height } = await pixels(await download(ui, action(row,'download'), 'example.png'));
    expect(width === 480 && height === 320, 'bounds');
    for (const p of [0, width - 1, width * (height - 1), width * height - 1]) {
        const i = p * 4;
        expect(data[i] >= 250 && data[i+1] >= 250 && data[i+2] >= 250 && data[i+3] === 255, 'preview');
    }
    expect(data.some((v,i) => i % 4 !== 3 && v < 100), 'preview');
}
