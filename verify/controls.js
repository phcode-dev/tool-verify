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

// Solid violet lossless WebP rectangles. Some browsers can only export PNG
// and JPEG from a canvas, so supply all three WebP samples as encoded bytes.
const violet = {
    '112x63': 'UklGRiQAAABXRUJQVlA4TBcAAAAvb4APAAfQmhLVt/8BICH8v69E9D+FAwA=',
    '21x14': 'UklGRh4AAABXRUJQVlA4TBEAAAAvFEADAAfQmhLVt/+BiOh/AAA=',
    '28x35': 'UklGRh4AAABXRUJQVlA4TBEAAAAvG4AIAAfQmhLVt/+BiOh/AAA='
};
export async function imageBytes(w, h, kind = 'png') {
    if (kind === 'webp') return Uint8Array.from(atob(violet[w + 'x' + h]), c => c.charCodeAt(0));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#4435be';
    ctx.fillRect(0, 0, w, h);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/' + kind));
    expect(blob?.type === 'image/' + kind, 'preview');
    return new Uint8Array(await blob.arrayBuffer());
}

export const presets = {
    '16:9': [1920, 1080], '4:3': [1600, 1200], '3:2': [1800, 1200],
    '1:1': [1080, 1080], '4:5': [1080, 1350], '9:16': [1080, 1920]
};

export function controls(frame) {
    const win = frame.contentWindow, doc = win.document;
    const get = id => doc.getElementById('ratio' + id);
    const text = id => get(id).textContent.trim();
    const panel = doc.querySelector('.ratio-workbench');
    function edit(name, value) {
        const field = get(name);
        expect(field.offsetWidth && !field.disabled && !field.readOnly, 'controls');
        field.value = String(value);
        field.dispatchEvent(new win.Event('input', { bubbles:true }));
        expect(field.value === String(value), 'sync');
    }
    function original(w, h) {
        edit('Width', w);
        edit('Height', h);
    }
    function choose(ratio) {
        const button = panel.querySelector('[data-ratio="' + ratio + '"]');
        expect(button.textContent.trim() === ratio && button.offsetWidth, 'controls');
        button.click();
        expect(button.getAttribute('aria-pressed') === 'true', 'selection');
    }
    function source(w, h) {
        expect(get('Width').value === String(w) && get('Height').value === String(h), 'sync');
    }
    // The caller supplies reduced proportions and independent expected pixels.
    function check(ratio, x, y, hint = 'Hint', photo = false, spelling = {}) {
        const [a, b] = ratio.split(':').map(Number);
        const size = x + ' × ' + y + ' px', css = 'aspect-ratio: ' + a + ' / ' + b + ';';
        expect(text('Value') === ratio && text('Compact') === ratio && get('Value').offsetWidth, 'preview');
        expect(text('Size') === size && get('Size').offsetWidth && !get('CopySize').disabled, 'sync');
        expect(get('NewWidth').value === (spelling.NewWidth ?? String(x)) &&
            get('NewHeight').value === (spelling.NewHeight ?? String(y)), 'sync');
        expect(text('Css') === css && get('Css').offsetWidth && !get('CopyCss').disabled, 'css');
        expect(text(hint) && text('Rounding') === text(hint) && !text('InputHint'), 'labels');
        expect(!panel.querySelector('[aria-invalid=true]'), 'controls');
        const buttons = [...panel.querySelectorAll('[data-ratio]')];
        expect(buttons.length === 6 && buttons.every(button =>
            button.getAttribute('aria-pressed') === String(button.dataset.ratio === ratio)), 'selection');
        const box = get('Frame').getBoundingClientRect();
        expect(!get('Frame').hidden && (box.width > 0 || box.height > 0) &&
            Math.abs(box.width * b - box.height * a) <= Math.max(a, b), 'preview');
        const image = get('Image');
        expect(photo ? !image.hidden && image.src.startsWith('blob:') && image.naturalWidth > 0 :
            image.hidden && !image.hasAttribute('src'), 'preview');
        return { size, css };
    }
    function reset() {
        get('Reset').click();
        source(1920, 1080);
        check('16:9', 1280, 720);
        expect(!text('Status') && !text('Error') && !panel.hasAttribute('aria-busy'), 'reset');
    }
    const writes = [];
    function clipboard(writeText = async text => { writes.push(text); }) {
        Object.defineProperty(win.navigator, 'clipboard', { configurable:true, value: writeText && { writeText } });
    }
    clipboard();
    async function copy(name, expected) {
        const button = get('Copy' + name), before = writes.length;
        button.focus({ preventScroll:true });
        button.click();
        await until(() => text('Status') === text('Copied') && button.classList.contains('is-copied'), 'copy');
        expect(text('Copied') && writes.length === before + 1 && writes[before] === expected, 'copy');
    }

    function file(data, kind = 'png') {
        return new win.File([data], 'violet.' + kind, { type:'image/' + kind });
    }
    function send(files, drop = false) {
        const transfer = new win.DataTransfer();
        for (const f of files) transfer.items.add(f);
        if (drop) {
            for (const name of ['dragover', 'drop']) {
                const event = new win.Event(name, { bubbles:true, cancelable:true });
                Object.defineProperty(event, 'dataTransfer', { value:transfer });
                expect(!get('Frame').dispatchEvent(event), 'events');
                expect(panel.classList.contains('is-dragging') === (name === 'dragover'), 'events');
            }
        } else {
            const input = get('File');
            input.files = transfer.files;
            input.dispatchEvent(new win.Event('change', { bubbles:true }));
            expect(!input.value, 'controls');
        }
    }
    async function load(files, drop = false, error = '') {
        const old = get('Image').src;
        send(files, drop);
        await until(() => !panel.hasAttribute('aria-busy'), 'preview');
        expect(!text('Status') && text('Error') === (error ? text(error) : ''), 'recovery');
        if (error || !files.length) {
            expect(get('Image').src === old && (!error || text('Error')), 'recovery');
        } else {
            const img = get('Image');
            expect(img.src !== old && img.src.startsWith('blob:') && !img.hidden, 'preview');
            await img.decode();
        }
    }
    async function photo(w, h, kind = 'png', drop = false) {
        await load([file(await imageBytes(w, h, kind), kind)], drop);
        expect(get('Image').naturalWidth === w && get('Image').naturalHeight === h, 'preview');
        source(w, h);
    }
    return { win, doc, panel, get, text, edit, original, choose, source, check, reset, writes, clipboard, copy,
        file, send, load, photo };
}

export async function calculate(ui, { entry, a, b, side, add }) {
    ui.reset();
    const ratio = a + ':' + b;
    const image = !['button', 'fields'].includes(entry);
    if (image) await ui.photo(7 * a, 7 * b, entry, side === 'Height');
    else if (entry === 'button') {
        ui.choose('1:1');
        ui.choose(ratio);
        ui.source(...presets[ratio]);
    } else {
        ui.original(43 * a, 43 * b);
        ui.source(43 * a, 43 * b);
    }
    // Start at an exact multiple, then move one pixel off that grid.
    const byWidth = side === 'Width';
    const value = 81 * (byWidth ? a : b) + add;
    const other = value * (byWidth ? b / a : a / b);
    expect(Number.isInteger(other) === !add, 'bounds');
    ui.edit('New' + side, value);
    const [x, y] = byWidth ? [value, Math.round(other)] : [Math.round(other), value];
    const { size, css } = ui.check(ratio, x, y, add ? 'Round' : 'Hint', image);
    await ui.copy('Size', size);
    await ui.copy('Css', css);
}
