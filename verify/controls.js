export function expect(ok, reason) {
    if (!ok) throw Error(reason);
}

export async function until(predicate, reason) {
    const end = performance.now() + 9000;
    while (!predicate()) {
        expect(performance.now() < end, reason);
        await new Promise(resolve => setTimeout(resolve, 20));
    }
}

// Observe the download link and the exact Blob its URL refers to. The link is
// detached, so a capture listener on the document would miss the click.
function capture(win, button) {
    const urls = new Map(), saves = [];
    const create = win.URL.createObjectURL;
    const prototype = win.HTMLAnchorElement.prototype;
    const descriptor = Object.getOwnPropertyDescriptor(prototype, 'click');
    const activate = prototype.click;
    win.URL.createObjectURL = function(blob) {
        const url = create.call(this, blob);
        urls.set(url, blob);
        return url;
    };
    prototype.click = function() {
        this.addEventListener('click', event => {
            event.preventDefault();
            saves.push({ name: this.download, blob: urls.get(this.href) });
        }, { once: true });
        activate.call(this);
    };
    try {
        button.click();
    } finally {
        win.URL.createObjectURL = create;
        if (descriptor) Object.defineProperty(prototype, 'click', descriptor);
        else delete prototype.click;
    }
    expect(saves.length === 1 && saves[0].blob?.type === 'image/png', 'events');
    return saves[0];
}

async function readPng(blob, w, h) {
    const bytes = await blob.arrayBuffer();
    const header = new DataView(bytes);
    expect(bytes.byteLength > 32 && header.getUint32(0) === 0x89504e47 && header.getUint32(4) === 0x0d0a1a0a &&
        header.getUint32(12) === 0x49484452 && header.getUint32(16) === w && header.getUint32(20) === h &&
        header.getUint32(bytes.byteLength - 8) === 0x49454e44, 'bounds');
    const image = new Image();
    image.src = URL.createObjectURL(blob);
    try {
        await image.decode();
        expect(image.naturalWidth === w && image.naturalHeight === h, 'bounds');
        const bitmap = document.createElement('canvas');
        bitmap.width = w;
        bitmap.height = h;
        bitmap.getContext('2d').drawImage(image, 0, 0);
        return bitmap;
    } finally {
        URL.revokeObjectURL(image.src);
    }
}

function checkPixels(bitmap, w, h, pixel, detail) {
    expect(bitmap.width === w && bitmap.height === h, 'bounds');
    const bytes = bitmap.getContext('2d').getImageData(0, 0, w, h).data;
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const rgba = pixel(x, y);
            if (!rgba) continue;
            const offset = (y * w + x) * 4;
            for (let channel = 0; channel < 4; channel++) {
                if (Math.abs(bytes[offset + channel] - rgba[channel]) <= 1) continue;
                if (!detail) throw Error('preview');
                // Only classify a mismatch. Blank means the entire image has zero alpha.
                const visible = bytes.some((value, i) => i % 4 === 3 && value > 0);
                const alpha = Math.abs(bytes[offset + 3] - rgba[3]) > 1;
                throw Error(detail + (!visible ? '-blank' : alpha ? '-alpha' : '-color'));
            }
        }
    }
}

export function controls(frame) {
    const win = frame.contentWindow, doc = frame.contentDocument;
    const el = id => doc.getElementById(id);
    const area = doc.querySelector('.svg-png-panel');
    const source = el('svgSource'), preview = el('pngPreview'), canvas = el('pngCanvas');
    const save = el('downloadPng'), paper = el('pngBackground'), width = el('pngWidth');
    const status = el('svgStatus');
    const attempted = [];
    doc.addEventListener('securitypolicyviolation', event => attempted.push(event.blockedURI));
    function checkResources() {
        const observed = win.performance.getEntriesByType('resource').map(entry => entry.name);
        expect([...observed, ...attempted].every(url => !/picture\.invalid|w3\.org/i.test(url)), 'navigation');
        expect(!win.sampleScriptRan, 'events');
    }

    function empty() {
        expect(!source.value && !width.value && !paper.checked && !el('pngFileName').textContent &&
            !el('pngSize').textContent && !status.textContent && save.disabled && canvas.hidden &&
            el('clearSvg').hidden && !el('exampleSvg').hidden, 'reset');
    }

    async function update(action, error = false) {
        const before = preview.dataset.render;
        action();
        await until(() => preview.dataset.render !== before, 'render-pending');
        expect(Boolean(status.textContent) === error && status.classList.contains('file-error') === error, 'recovery');
    }

    function setWidth(number, error) {
        return update(() => {
            width.value = String(number);
            width.dispatchEvent(new win.Event('input', { bubbles: true }));
        }, error);
    }

    async function paste(text) {
        const editor = doc.querySelector('#svgEditor .cm-content');
        editor.focus({ preventScroll: true });
        win.getSelection().selectAllChildren(editor);
        const event = new win.ClipboardEvent('paste', {
            bubbles: true, cancelable: true, clipboardData: new win.DataTransfer()
        });
        // The event can own a different clipboard from the constructor input.
        event.clipboardData.setData('text/plain', text);
        await update(() => editor.dispatchEvent(event));
        expect(source.value === text, 'pasted-content');
    }

    function transfer(name, data, type = 'image/svg+xml') {
        const payload = new win.DataTransfer();
        payload.items.add(new win.File([data], name, { type }));
        return payload;
    }

    function open(payload, error) {
        return update(() => {
            const picker = el('svgFile');
            picker.files = payload.files;
            picker.dispatchEvent(new win.Event('change', { bubbles: true }));
        }, error);
    }

    function drag(target, type, dataTransfer) {
        const event = new win.DragEvent(type, { bubbles: true, cancelable: true, dataTransfer });
        target.dispatchEvent(event);
        return event.defaultPrevented;
    }

    function drop(payload) {
        const active = () => area.classList.contains('is-drop-target');
        expect(drag(area, 'dragover', payload) && active(), 'events');
        return update(() => expect(drag(area, 'drop', payload) && !active(), 'events'));
    }

    async function picture(name, w, h, pixel, example) {
        expect(!canvas.hidden && canvas.getBoundingClientRect().width && !save.disabled &&
            el('pngFileName').textContent === name && el('pngSize').textContent === w + ' × ' + h &&
            width.valueAsNumber === w, 'output-controls');
        checkPixels(canvas, w, h, pixel, example && example + '-preview');
        const output = capture(win, save);
        expect(output.name === name, 'labels');
        checkPixels(await readPng(output.blob, w, h), w, h, pixel, example && example + '-export');
    }

    return { win, doc, el, source, width, status, area, paper, canvas, save, update, empty, checkResources,
        paste, transfer, open, drag, drop, setWidth, picture };
}
