import { expect, imageBytes, pause, presets, until } from './controls.js';
import { layout } from './locales.js';

async function quickStart(ui) {
    ui.edit('NewWidth', 1200);
    ui.check('16:9', 1200, 675);
    await ui.copy('Size', '1200 × 675 px');
    await ui.copy('Css', 'aspect-ratio: 16 / 9;');
    const sample = ui.doc.createElement('div');
    sample.style.cssText = 'position:absolute;width:320px;' + ui.writes[1];
    ui.doc.body.append(sample);
    expect(sample.offsetHeight === 180, 'css');
    sample.remove();
    ui.edit('NewHeight', 900);
    ui.check('16:9', 1600, 900);
}

async function turnPhoto(ui) {
    ui.edit('NewHeight', 514);
    await ui.photo(75, 50);
    ui.check('3:2', 771, 514, 'Hint', true);
    ui.get('Swap').click();
    ui.source(50, 75);
    ui.check('2:3', 514, 771, 'Hint', true);
    const picture = ui.get('Image').getBoundingClientRect();
    expect(picture.width > 0 && Math.abs(picture.width - picture.height * 2 / 3) < 1, 'preview');
    const original = ui.get('Image').src;
    ui.choose('4:5');
    ui.source(50, 75);
    ui.check('4:5', 514, 643, 'Round', true);
    expect(ui.get('Image').src === original, 'preview');
    await ui.photo(112, 63, 'webp', true);
    ui.check('16:9', 514, 289, 'Round', true);
    ui.reset();
}

async function fitPicture(ui) {
    await ui.photo(192, 111, 'jpeg');
    const src = ui.get('Image').src;
    function inspect(w, h, ratio, x, y, hint = 'Hint') {
        ui.source(w, h);
        ui.check(ratio, x, y, hint, true);
        const photo = ui.get('Image');
        const frame = ui.get('Frame').getBoundingClientRect();
        const bounds = photo.getBoundingClientRect();
        const css = ui.win.getComputedStyle(photo);
        expect(photo.src === src && photo.complete && photo.naturalWidth === 192 && photo.naturalHeight === 111 &&
            css.objectFit === 'cover' && css.visibility === 'visible' && bounds.width > 0 &&
            ['top','bottom','left','right'].every(key => Math.abs(bounds[key] - frame[key]) < 1), 'preview');
    }
    inspect(192, 111, '64:37', 1280, 740);
    for (const shape of ['3:2', '3:2']) {
        ui.choose(shape);
        inspect(192, 111, shape, 1280, 853, 'Round');
    }
    await ui.copy('Css', 'aspect-ratio: 3 / 2;');
    ui.edit('NewHeight', 844);
    inspect(192, 111, '3:2', 1266, 844);
    ui.choose('9:16');
    inspect(192, 111, '9:16', 475, 844, 'Round');
    await ui.load([]);
    await ui.load([ui.file(new Uint8Array([71, 73, 70]))], false, 'FileError');
    inspect(192, 111, '9:16', 475, 844, 'Round');
    ui.get('Swap').click();
    inspect(111, 192, '16:9', 844, 475, 'Round');
    ui.edit('Width', 96);
    inspect(96, 192, '1:2', 844, 1688);
    ui.choose('4:3');
    inspect(111, 192, '4:3', 844, 633);
    ui.reset();
}

function allButtons(ui) {
    ui.edit('NewWidth', 864);
    for (const [name, h] of [['4:3', 648], ['3:2', 576], ['1:1', 864], ['4:5', 1080], ['9:16', 1536], ['16:9', 486]]) {
        ui.choose(name);
        ui.source(...presets[name]);
        ui.check(name, 864, h);
    }
}

function pixelTies(ui) {
    // Half up, just under a half, scaling from the other axis and a 1px floor.
    for (const [width, height] of [[24, 14], [22, 12], [25, 14]]) {
        ui.edit('NewWidth', width);
        ui.check('16:9', width, height, 'Round');
    }
    ui.choose('3:2');
    ui.edit('NewHeight', 117);
    ui.check('3:2', 176, 117, 'Round');
    ui.original(2, 4096);
    ui.edit('NewHeight', 13);
    ui.check('1:2048', 1, 13, 'Minimum');
    ui.original(4096, 2);
    ui.edit('NewWidth', 3);
    ui.check('2048:1', 3, 1, 'Minimum');
    ui.original(2732, 1536);
    ui.edit('NewWidth', 683);
    ui.check('683:384', 683, 384);
}

async function pixelCeiling(ui) {
    const cap = 9999999, near = cap - 1;
    ui.original(1, 1);
    for (const n of [1, cap]) {
        ui.edit('NewWidth', n);
        ui.check('1:1', n, n);
    }
    ui.original(cap, near);
    ui.check(cap + ':' + near, cap, near);
    ui.edit('NewHeight', cap);
    expect(!ui.get('NewWidth').value && !ui.text('Size') && ui.get('CopySize').disabled &&
        ui.text('Rounding') === ui.text('Overflow') && !ui.get('CopyCss').disabled, 'bounds');
    await ui.copy('Css', 'aspect-ratio: 9999999 / 9999998;');
    ui.edit('NewHeight', near);
    ui.check(cap + ':' + near, cap, near);
}

async function scripts(ui) {
    const n = 257;
    const spellings = ['257', '٢٥٧', '۲۵۷', '२५७', '２５７', '൨൫൭', '𝟚𝟝𝟟', '2۵७', '২৫৭'];
    // Use the same prime in every field. The source factors are coprime to it.
    const examples = [
        ['Width', '257:1080', 1280, Math.round(1280 * 1080 / n)],
        ['Height', '1920:257', 1280, Math.round(1280 * n / 1920)],
        ['NewWidth', '16:9', n, Math.round(n * 9 / 16)],
        ['NewHeight', '16:9', Math.round(n * 16 / 9), n]
    ];
    for (const [field, ratio, x, y] of examples) {
        ui.reset();
        for (const spelling of spellings) {
            ui.edit(field, spelling);
            const output = ui.check(ratio, x, y, 'Round', false, { [field]:spelling });
            expect(ui.get(field).getAttribute('aria-invalid') === 'false', 'controls');
            await ui.copy('Size', output.size);
            await ui.copy('Css', output.css);
        }
    }
}

function invalid(ui, target) {
    for (const axis of ['Width', 'Height']) {
        const name = (target ? 'New' : '') + axis;
        for (const bad of ['', '0', ' 27', '-5', '+9', '10.3', '⅞', '1e3', '1,007', '١٢٫٥', '٠', '10000000']) {
            ui.reset();
            ui.edit(name, bad);
            expect(ui.get(name).getAttribute('aria-invalid') === 'true' &&
                ui.text(target ? 'Rounding' : 'InputHint') === ui.text('Range'), 'bounds');
            expect(!ui.text('Size') && ui.get('CopySize').disabled && ui.get('CopyCss').disabled === !target &&
                ui.text('Value') === (target ? '16:9' : '') && ui.get('Frame').hidden === !target &&
                ui.text('Css') === (target ? 'aspect-ratio: 16 / 9;' : ''), 'recovery');
            if (target) expect(!ui.get(axis === 'Width' ? 'NewHeight' : 'NewWidth').value, 'sync');
            ui.edit(name, ui.get(name).defaultValue);
            ui.check('16:9', 1280, 720);
        }
    }
}

// APP1 carries a big-endian TIFF directory with one orientation tag.
function cameraTag(turn) {
    return new Uint8Array([255, 225, 0, 34, 69, 120, 105, 102, 0, 0,
        77, 77, 0, 42, 0, 0, 0, 8, 0, 1, 1, 18, 0, 3, 0, 0, 0, 1, 0, turn, 0, 0, 0, 0, 0, 0]);
}

// The same lossless 60 × 40 bitmap in both formats, red/green above blue/yellow.
// Include encoded WebP so the check also runs on browsers without a WebP encoder.
const quadrants = {
    png: 'iVBORw0KGgoAAAANSUhEUgAAADwAAAAoCAIAAAAt2Q6oAAAAUUlEQVRYw+3XwQkAMQwDwfj679nXQX4CBWYLEIN/' +
        'nj2pJjb9xczBoKGhC4KGhi4IGhq6IGjoS3NO6pXbndDyk5eGhoYuCBoauiBoaOiCoKEv/SwtBUzBVLppAAAAAElFTkSuQmCC',
    webp: 'UklGRkAAAABXRUJQVlA4TDMAAAAvO8AJAB8gEEjaH3qN+RcQFPk/2vwHXyRATSMpECapsUaNyXcFXBnR/wloDmdxGGexOAAA'
};

function taggedQuadrants(kind, turn) {
    const bytes = Uint8Array.from(atob(quadrants[kind]), c => c.charCodeAt(0));
    const tiff = cameraTag(turn).slice(10);
    if (kind === 'png') {
        // Insert eXIf after IHDR. PNG checksums include the chunk name and data.
        const chunk = new Uint8Array([101, 88, 73, 102, ...tiff]);
        let crc = 0xffffffff;
        for (const byte of chunk) {
            crc ^= byte;
            for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
        }
        const checksum = new DataView(new ArrayBuffer(4));
        checksum.setUint32(0, ~crc);
        return new Blob([bytes.slice(0, 33), new Uint8Array([0, 0, 0, tiff.length]), chunk, checksum, bytes.slice(33)]);
    }
    // Extend the tiny lossless RIFF with VP8X (EXIF flag, canvas minus one) and EXIF.
    const vp8x = new Uint8Array([10, 0, 0, 0, 8, 0, 0, 0, 59, 0, 0, 39, 0, 0]);
    const length = bytes.length - 8 + 18 + 8 + tiff.length;
    return new Blob(['RIFF', new Uint8Array([length, 0, 0, 0]), 'WEBPVP8X', vp8x, bytes.slice(12),
        'EXIF', new Uint8Array([tiff.length, 0, 0, 0]), tiff]);
}

function checkQuadrants(ui, order) {
    const img = ui.get('Image');
    const picture = img.getBoundingClientRect(), frame = ui.get('Frame').getBoundingClientRect();
    expect(picture.width > 0 && picture.height > 0 && ['left', 'right', 'top', 'bottom'].every(side =>
        Math.abs(picture[side] - frame[side]) < 1), 'preview');

    // drawImage includes any native orientation. Apply the remaining CSS axes
    // about the center and read the four colors in display order.
    const css = ui.win.getComputedStyle(img).transform;
    const axes = css === 'none' ? new DOMMatrix() : new DOMMatrix(css);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 2;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingEnabled = false;
    ctx.setTransform(axes.a, axes.b, axes.c, axes.d, 1, 1);
    ctx.drawImage(img, -1, -1, 2, 2);
    const pixels = ctx.getImageData(0, 0, 2, 2).data;
    const palette = { R:[255, 0, 0], G:[0, 255, 0], B:[0, 0, 255], Y:[255, 255, 0] };
    for (let i = 0; i < 4; i++) {
        expect(pixels[4 * i + 3] > 240 && palette[order[i]].every((value, channel) =>
            Math.abs(pixels[4 * i + channel] - value) < 32), 'preview');
    }
}

async function cameraAxes(ui) {
    const bytes = await imageBytes(81, 54, 'jpeg');
    const single = Array.from({ length:8 }, (_, index) => [index + 1]);
    for (const tags of [...single, [6, 1], [1, 6]]) {
        const data = new Blob([bytes.slice(0, 2), ...tags.map(cameraTag), bytes.slice(2)]);
        await ui.load([ui.file(data, 'jpeg')]);
        const img = ui.get('Image');
        // For competing tags, judge the dimensions by the photo actually shown.
        const tall = tags.length === 1 ? tags[0] >= 5 : img.naturalHeight > img.naturalWidth;
        const [w, h] = tall ? [54, 81] : [81, 54];
        expect(img.naturalWidth === w && img.naturalHeight === h, 'preview');
        ui.source(w, h);
        ui.check(tall ? '2:3' : '3:2', 1280, tall ? 1920 : 853, tall ? 'Hint' : 'Round', true);
    }
    ui.reset();

    // EXIF 1–8, reading each row left to right. Test transpose and clockwise
    // rotation first: they have the same dimensions but different corners.
    const orders = ['RGBY', 'GRYB', 'YBGR', 'BYRG', 'RBGY', 'BRYG', 'YGBR', 'GYRB'];
    for (const kind of ['png', 'webp']) {
        for (const turn of [5, 6, 7, 8, 1, 2, 3, 4]) {
            const order = orders[turn - 1], tall = turn >= 5;
            const [w, h] = tall ? [40, 60] : [60, 40];
            const side = tall ? 1920 : 853, hint = tall ? 'Hint' : 'Round';
            await ui.load([ui.file(taggedQuadrants(kind, turn), kind)], kind === 'webp');
            ui.source(w, h);
            ui.check(tall ? '2:3' : '3:2', 1280, side, hint, true);
            checkQuadrants(ui, order);
            ui.get('Swap').click();
            ui.source(h, w);
            ui.check(tall ? '3:2' : '2:3', side, 1280, hint, true);
            checkQuadrants(ui, order[2] + order[0] + order[3] + order[1]);
            ui.choose('1:1');
            ui.source(h, w);
            ui.check('1:1', 1280, 1280, 'Hint', true);
            checkQuadrants(ui, order[2] + order[0] + order[3] + order[1]);
            ui.reset();
        }
    }
}

async function keepPhoto(ui) {
    await ui.photo(75, 50, 'jpeg');
    ui.check('3:2', 1280, 853, 'Round', true);
    const gif = Uint8Array.from(atob('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=='), x => x.charCodeAt(0));
    await ui.load([]);
    ui.check('3:2', 1280, 853, 'Round', true);
    await ui.load([ui.file(gif, 'gif')], true, 'FileError');
    ui.check('3:2', 1280, 853, 'Round', true);
    await ui.photo(28, 35, 'webp', true);
    const png = await imageBytes(9, 7);
    for (const files of [[ui.file(png.slice(0, 23))], [ui.file(png), ui.file(png)]]) {
        await ui.load(files, false, 'FileError');
        ui.check('4:5', 1280, 1600, 'Hint', true);
    }
    await ui.load([ui.file(png, 'jpeg')]);
    ui.check('9:7', 1280, 996, 'Round', true);
}

async function uploadBounds(ui) {
    const cap = 50 * 1024 * 1024;
    // Simulate only the reported size, keeping actual file reads small.
    const file = ui.file(await imageBytes(75, 50));
    let bytes = cap, observed = 0;
    const proto = ui.win.File.prototype;
    Object.defineProperty(proto, 'size', { configurable:true, get() { observed++; return bytes; } });
    try {
        await ui.load([file]);
        ui.check('3:2', 1280, 853, 'Round', true);
        expect(observed > 0, 'bounds');
        observed = 0;
        bytes++;
        await ui.load([file], false, 'Large');
        expect(observed > 0, 'bounds');
        ui.check('3:2', 1280, 853, 'Round', true);
    } finally {
        delete proto.size;
    }
    // One-bit PNGs of 16384 x 1, 16385 x 1 and 6001 x 4000 pixels.
    const pictures = [
        'iVBORw0KGgoAAAANSUhEUgAAQAAAAAABAQAAAAAO5Iv1AAAAF0lEQVRIx2NgGAWjYBSMglEwCkbBiAMACAEAAaz54RgAAAAASUVORK5CYII=',
        'iVBORw0KGgoAAAANSUhEUgAAQAEAAAABAQAAAADhJuDLAAAAF0lEQVRIx2NgGAWjYBSMglEwCkbByAMACAIAAeq0KjgAAAAASUVORK5CYII=',
        'iVBORw0KGgoAAAANSUhEUgAAF3EAAA+gAQAAAABi4h9WAAALeUlEQVR4nO3BAQEAAACCIP+vbkhAAQ' +
            'A'.repeat(3883) + 'MCPAeijAAHVnsApAAAAAElFTkSuQmCC'
    ];
    for (const [i, encoded] of pictures.entries()) {
        await ui.load([ui.file(Uint8Array.from(atob(encoded), x => x.charCodeAt(0)))], true, i ? 'Large' : '');
        ui.source(16384, 1);
        ui.check('16384:1', 1280, 1, 'Minimum', true);
    }
}

async function slowPicture(ui) {
    const { win, get, text, panel, check } = ui;
    const old = ui.file(await imageBytes(91, 35)), recent = ui.file(await imageBytes(28, 35));
    const changes = [
        [() => ui.edit('Width', 1080), ['1:1', 576, 576]],
        [() => ui.edit('NewHeight', 360), ['16:9', 640, 360]],
        [() => ui.choose('4:3'), ['4:3', 576, 432]],
        [() => get('Swap').click(), ['9:16', 324, 576]],
        [() => ui.reset(), ['16:9', 1280, 720]],
        [() => ui.load([recent], true), ['4:5', 576, 720, 'Hint', true]]
    ];
    for (const [change, result] of changes) {
        ui.reset();
        ui.edit('NewWidth', 576);
        let release;
        const suspended = new Promise(resolve => { release = resolve; });
        const read = win.File.prototype.arrayBuffer;
        let held = false;
        win.File.prototype.arrayBuffer = function () {
            held = true;
            return suspended;
        };
        try {
            ui.send([old]);
            expect(held && panel.getAttribute('aria-busy') === 'true' && text('Status') === text('Busy'), 'events');
        } finally {
            delete win.File.prototype.arrayBuffer;
        }
        await change();
        expect(!text('Status') && !panel.hasAttribute('aria-busy'), 'recovery');
        const before = get('Image').src;
        let allocations = 0;
        const create = win.URL.createObjectURL;
        win.URL.createObjectURL = blob => { allocations++; return create(blob); };
        try {
            release(await read.call(old));
            await suspended;
            await pause(20);
            expect(!allocations && !text('Error') && get('Image').src === before, 'recovery');
            check(...result);
        } finally {
            win.URL.createObjectURL = create;
        }
    }
}

async function blocked(ui, reject) {
    const { win, doc, get, text, clipboard, writes } = ui;
    ui.edit('NewWidth', 1024);
    await ui.copy('Size', '1024 × 576 px');
    ui.edit('NewHeight', 630);
    const { css, size } = ui.check('16:9', 1120, 630);
    const expected = reject ? size : css, button = get(reject ? 'CopySize' : 'CopyCss');
    const denied = [], commands = [];
    clipboard(reject ? async data => { denied.push(data); throw Error('denied'); } : null);
    doc.execCommand = action => {
        const box = doc.querySelector('textarea[readonly][aria-hidden=true]');
        commands.push([action, box?.dataset.clarityMask, box?.value.slice(box.selectionStart, box.selectionEnd)]);
        return !reject;
    };
    button.focus({ preventScroll:true });
    button.click();
    await until(() => text('Status') === text(reject ? 'Blocked' : 'Copied'), 'copy');
    expect(commands.length === 1 && commands[0].join('|') === 'copy|true|' + expected &&
        !doc.querySelector('textarea') && button.classList.contains('is-copied') === !reject, 'copy');
    expect(doc.activeElement === button && denied.length === Number(reject), 'selection');
    if (reject) expect(denied[0] === expected && win.getSelection().toString() === expected, 'selection');

    // Hold a new write, then let a later edit and successful copy overtake it.
    let fail, pending;
    clipboard(value => {
        pending = value;
        return new Promise((_, rejectWrite) => { fail = rejectWrite; });
    });
    get('CopyCss').click();
    expect(pending === css && !text('Status'), 'copy');
    ui.choose('1:1');
    clipboard();
    await ui.copy('Size', '630 × 630 px');
    get('NewWidth').focus({ preventScroll:true });
    fail(Error('denied'));
    await pause(20);
    expect(commands.length === 1 && writes.length === 2 && writes[1] === '630 × 630 px' &&
        doc.activeElement === get('NewWidth') && text('Status') === text('Copied') &&
        get('CopySize').classList.contains('is-copied') && !doc.querySelector('textarea') &&
        win.getSelection().toString() !== 'aspect-ratio: 1 / 1;', 'recovery');
    ui.check('1:1', 630, 630);
    await ui.copy('Css', 'aspect-ratio: 1 / 1;');
}

async function focusOrder(ui) {
    const { get, doc, panel } = ui;
    const stops = [...panel.querySelectorAll('button,input:not([hidden]),[tabindex]')];
    const order = ['File', 'Width', 'Swap', 'Height', '16:9', '4:3', '3:2', '1:1', '4:5', '9:16',
        'CopySize', 'NewWidth', 'NewHeight', 'Reset', 'Css', 'CopyCss'];
    expect(stops.length === order.length, 'controls');
    for (const [i, stop] of stops.entries()) {
        expect((stop.dataset.ratio || stop.id.slice(5)) === order[i] && stop.tabIndex === 0, 'controls');
        stop.focus({ preventScroll:true });
        expect(doc.activeElement === stop, 'controls');
    }
    let requests = 0;
    get('File').addEventListener('click', event => { event.preventDefault(); requests++; });
    get('Open').click();
    expect(requests === 1, 'events');
    ui.edit('NewWidth', 1360);
    get('Swap').focus();
    get('Swap').click();
    const output = ui.check('9:16', 765, 1360);
    await ui.copy('Size', output.size);
    await ui.copy('Css', output.css);
    get('Reset').focus();
    ui.reset();
    expect(doc.activeElement === get('Reset'), 'controls');
}

async function stayLocal(ui) {
    const { win, doc, get } = ui;
    const raw = await (await fetch(win.location.pathname)).text();
    const html = new DOMParser().parseFromString(raw, 'text/html');
    const masked = ['File', 'Image', 'Width', 'Height', 'NewWidth', 'NewHeight', 'Css', 'Size', 'Value', 'Error', 'Status'];
    const verifyMask = tree => expect(masked.every(name =>
        tree.getElementById('ratio' + name)?.closest('[data-clarity-mask=true]')), 'controls');
    verifyMask(html);
    verifyMask(doc);
    const name = 'violet-frame-492.png', marker = 'violet-pixels-739';
    const attempts = [], events = [];
    // Record requests inside the tool frame only and stop them before transport.
    win.fetch = async (url, options) => { attempts.push([url, options?.body]); return new win.Response(); };
    win.XMLHttpRequest.prototype.send = body => { attempts.push([null, body]); };
    win.navigator.sendBeacon = (url, data) => { attempts.push([url, data]); return true; };
    await win.fetch('/' + name, { method:'POST', body:marker });
    expect(attempts.length === 1 && attempts[0][0].includes(name) && attempts[0][1] === marker, 'events');
    attempts.length = 0;
    win.gtag = (...args) => events.push(args);
    const start = win.performance.now();
    const file = new win.File([await imageBytes(44, 55), marker], name, { type:'image/png' });
    await ui.load([file]);
    ui.check('4:5', 1280, 1600, 'Hint', true);
    expect(get('Image').src.startsWith('blob:' + win.location.origin), 'preview');
    verifyMask(doc);
    await pause(30);
    const requests = win.performance.getEntriesByType('resource').filter(entry => entry.startTime >= start);
    expect(!attempts.length && !requests.some(r => r.name.includes(name) || r.name.includes(marker) ||
        new URL(r.name).protocol.startsWith('http') && new URL(r.name).origin !== win.location.origin), 'events');
    for (const [event, action] of [['tool_engaged', 'calculator'], ['tool_success', 'calculate']]) {
        const hits = events.filter(call => call[0] === 'event' && call[1] === event);
        const details = hits[0]?.[2];
        expect(hits.length === 1 && details?.tool_id === 'aspect_ratio_calculator' &&
            details.action === action && Object.keys(details).length === 2, 'events');
    }
    expect(!JSON.stringify(events).includes(name) && !JSON.stringify(events).includes(marker), 'events');
}

export const journeys = {
    'quick-start':quickStart, 'turn-photo':turnPhoto, 'fit-picture':fitPicture, 'all-buttons':allButtons,
    'pixel-ties':pixelTies, 'pixel-ceiling':pixelCeiling, 'digit-scripts':scripts,
    'broken-original':ui => invalid(ui, false), 'broken-scale':ui => invalid(ui, true),
    'camera-axes':cameraAxes, 'keep-photo':keepPhoto, 'upload-bounds':uploadBounds,
    'slow-picture':slowPicture, 'legacy-write':ui => blocked(ui, false), 'select-to-copy':ui => blocked(ui, true),
    'focus-order':focusOrder, reflow:layout, 'stay-local':stayLocal
};
