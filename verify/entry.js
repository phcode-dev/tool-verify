import { action, download, expect, pixels, results, select } from './controls.js';
import { openPage } from './locales.js';

// Synthetic 24 x 16 tiles, 8 x 8 each, Pillow JPEG quality 100, no subsampling.
// The monochrome levels are exact. The CMYK tiles use paper, C, M, Y, K,
// and (32,160,88,96). Pillow's CMYK to RGB conversion supplies the reference.
const gray = '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEB' +
    'AQEBAQEBAQEBAQEBAQEBAQH/wAALCAAQABgBAREA/8QAFQABAQAAAAAAAAAAAAAAAAAACQv/xAAUEAEAAAAAAAAAAAAAAAAA' +
    'AAAA/9oACAEBAAA/AJ/5SDAGoOQcB//Z';
const ink = '/9j/7gAOQWRvYmUAZAAAAAAA/9sAQwABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEB' +
    'AQEBAQEBAQEBAQEBAQEB/8AAFAgAEAAYBEMRAE0RAFkRAEsRAP/EABcAAQEBAQAAAAAAAAAAAAAAAAALCgn/xAAUEAEAAAAA' +
    'AAAAAAAAAAAAAAAA/9oADgRDAE0AWQBLAAA/AN/Dfw38N/CAOAv8IA4C/wAIA4C/wgDuf6X+yfqfD//Z';

// RGB inputs (193,72,56) (103,184,121) (201,90,199) (119,60,200)
// (88,165,210) (97,151,75). LittleCMS generated the Display P3 profile
// from D65, P3 primaries and the sRGB curve. Reference values come from
// decoding the JPEG with Pillow and converting to sRGB using ImageCms.
const wide = '/9j/4AAQSkZJRgABAQAAAQABAAD/4gJYSUNDX1BST0ZJTEUAAQEAAAJIbGNtcwRAAABtbnRyUkdCIFhZWiAH0AABAAEAAAAA' +
    'AABhY3NwQVBQTAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA9tYAAQAAAADTLWxjbXMAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
    'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAtkZXNjAAABCAAAADRjcHJ0AAABPAAAAEx3dHB0AAABiAAAABRjaGFkAAABnAAA' +
    'ACxyWFlaAAAByAAAABRiWFlaAAAB3AAAABRnWFlaAAAB8AAAABRyVFJDAAACBAAAACBnVFJDAAACBAAAACBiVFJDAAACBAAA' +
    'ACBjaHJtAAACJAAAACRtbHVjAAAAAAAAAAEAAAAMZW5VUwAAABgAAAAcAFIARwBCACAAYgB1AGkAbAB0AC0AaQBubWx1YwAA' +
    'AAAAAAABAAAADGVuVVMAAAAwAAAAHABOAG8AIABjAG8AcAB5AHIAaQBnAGgAdAAsACAAdQBzAGUAIABmAHIAZQBlAGwAeVhZ' +
    'WiAAAAAAAAD21gABAAAAANMtc2YzMgAAAAAAAQxCAAAF3v//8yUAAAeTAAD9kP//+6H///2iAAAD3AAAwG5YWVogAAAAAAAA' +
    'g98AAD2/////u1hZWiAAAAAAAAAoOAAAEQsAAMi5WFlaIAAAAAAAAEq/AACxNwAACrlwYXJhAAAAAAADAAAAAmZmAADypwAA' +
    'DVkAABPQAAAKW2Nocm0AAAAAAAMAAAAArhQAAFHsAABD1wAAsKQAACZmAAAPXP/bAEMAAQEBAQEBAQEBAQEBAQEBAQEBAQEB' +
    'AQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAf/bAEMBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEB' +
    'AQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAf/AABEIABAAGAMBEQACEQEDEQH/xAAVAAEBAAAAAAAA' +
    'AAAAAAAAAAAICf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/xAAXAQEBAQEAAAAAAAAAAAAAAAAICQoH/8QAFBEBAAAAAAAAAAAA' +
    'AAAAAAAAAP/aAAwDAQACEQMRAD8AJ4Pr4K8OoMe47rYNSCV5gAutQG6D4rs/5UP/2Q==';

const decode = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));

function oriented(direction) {
    // Replace the JFIF header with an EXIF APP1 segment. Exercise both TIFF byte orders.
    const little = direction % 2 === 0;
    const app = new Uint8Array(58);
    app.set([0xff, 0xe1, 0, 56, 69, 120, 105, 102, 0, 0, ...(little ? [73, 73] : [77, 77])]);
    const view = new DataView(app.buffer, 10);
    const short = (offset, n) => view.setUint16(offset, n, little);
    const long = (offset, n) => view.setUint32(offset, n, little);
    short(2, 42);
    long(4, 8);
    short(8, 2);
    short(10, 0x10f); short(12, 2); long(14, 10); long(18, 38);
    short(22, 0x112); short(24, 3); long(26, 1); short(30, direction);
    app.set(new TextEncoder().encode('SIX-TILES'), 48);
    const base = decode(gray);
    return [base.slice(0, 2), app, base.slice(20)];
}

function checkTiles(palette, order = '012345', columns = 3, tolerance = 0) {
    return image => {
        const { width, height, data } = image;
        expect(width === columns * 8 && height === 48 / columns, 'bounds');
        for (let y = 0; y < height; ++y) for (let x = 0; x < width; ++x) {
            const tile = order[Math.floor(y / 8) * columns + Math.floor(x / 8)];
            const rgb = palette[tile];
            const index = (y * width + x) * 4;
            expect(rgb.every((c, i) => Math.abs(c - data[index + i]) <= tolerance) &&
                data[index + 3] === 255, 'preview');
        }
    };
}

function rotations() {
    const palette = [0, 41, 89, 142, 199, 255].map(c => [c, c, c]);
    // Row-major tile labels after each of the eight EXIF orientations.
    return ['012345', '210543', '543210', '345012', '031425', '304152', '524130', '251403']
        .map((order, i) => ({
            name: 'tiles-' + (i + 1),
            parts: oriented(i + 1),
            check: checkTiles(palette, order, i < 4 ? 3 : 2)
        }));
}

function colors() {
    return [
        { name: 'print', parts: [decode(ink)], check: checkTiles([
            [255,255,255], [0,255,255], [255,0,255], [255,255,0], [0,0,0], [139,59,104]
        ]) },
        { name: 'display', parts: [decode(wide)], check: checkTiles([
            [209,59,47], [70,186,114], [218,81,206], [128,56,207], [52,167,213], [78,153,64]
        ], '012345', 3, 4) } // Allow rounding in the independent JPEG and ICC conversions.
    ];
}

function readImage(image) {
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0);
    return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

function pngExif(bytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const text = new TextDecoder('latin1').decode(bytes);
    expect(!text.includes('SIX-TILES'), 'preview');
    let exif;
    for (let pos = 8; pos + 12 <= bytes.length; pos += view.getUint32(pos) + 12) {
        const name = text.slice(pos + 4, pos + 8);
        if (name === 'eXIf') {
            expect(!exif, 'preview');
            exif = bytes.subarray(pos + 8, pos + 8 + view.getUint32(pos));
        }
        if (name === 'IEND') {
            expect(pos + 12 === bytes.length && view.getUint32(pos) === 0, 'preview');
            return exif;
        }
    }
    throw Error('preview');
}

async function checkMetadata(bytes, { width, height }) {
    const actual = pngExif(bytes);
    if (!actual) return;
    // Safari can write fresh sRGB and size tags. Only allow the exact bytes
    // the same browser emits for a canvas with no source photograph.
    const blank = document.createElement('canvas');
    blank.width = width;
    blank.height = height;
    blank.getContext('2d').fillRect(0, 0, width, height);
    const control = await new Promise(resolve => blank.toBlob(resolve, 'image/png'));
    const expected = pngExif(new Uint8Array(await control.arrayBuffer()));
    expect(actual.length === expected?.length && actual.every((v,i) => expected[i] === v), 'preview');
}

function watchWorkers(win, local) {
    let blocked = 0, completed = 0;
    win.Worker = new Proxy(win.Worker, {
        construct(Worker, args) {
            if (local) {
                ++blocked;
                throw new win.DOMException('Unavailable', 'SecurityError');
            }
            const worker = new Worker(...args);
            worker.addEventListener('message', ({ data }) => {
                if (data?.blob?.type === 'image/png') ++completed;
            });
            return worker;
        }
    });
    return count => expect((local ? blocked : completed) === count, 'recovery');
}

async function convert(ui, fixtures, local) {
    const verifyWorker = watchWorkers(ui.win, local);
    select(ui, fixtures.map(f => new ui.win.File(f.parts, f.name + '.jpg', { type: 'image/jpeg' })));
    const rows = await results(ui, ...fixtures.map(() => 'ready'));
    verifyWorker(fixtures.length);
    for (const [i, { name, check }] of fixtures.entries()) {
        check(readImage(rows[i].querySelector('img')));
        const bytes = await download(ui, action(rows[i], 'download'), name + '.png');
        const output = await pixels(bytes);
        check(output);
        await checkMetadata(bytes, output);
    }
}

async function texture() {
    // Pillow grayscale JPEG, 19 x 13, quality 88, sample i = (71*i + 29*floor(i/2)) mod 256.
    // Use a fixed unprofiled image to isolate PNG encoding from ICC transforms.
    const data = '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAQDAwMDAgQDAwMEBAQFBgoGBgUFBgwICQcKDgwPDg4MDQ0PERYTDxAVEQ0NExoT' +
        'FRcYGRkZDxIbHRsYHRYYGRj/wAALCAANABMBAREA/8QAFwAAAwEAAAAAAAAAAAAAAAAAAwQFBv/EACIQAAICAgMAAQUAAAAA' +
        'AAAAAAIDAQQFBhESExQABxUiI//aAAgBAQAAPwCUOY13IZWrWua5YDWcOoAwWq00zKnvKQJA2YmQMiZEewp4g2QsWu8F+Piv' +
        'U3G8rK5PbbK69vZLKo+FmGPk6+MrlPmw0CsImRmRUoXhwbzHyrAICpi16Nf7HjSEN70KxldhEiG5bs2rJtMoKYETivTYpZCP' +
        'UZUBkKpHzif0+hh8Z+uDk5rdlOxScj8dzCZ2C5eKr4mfMEfYwlthnMHY5hfKlxIlQu1wo2bzTdYaVRuaaTgOFuYWMDoxolEc' +
        'A5sfzWcD1qq5BQdpJk5zZN4p6VsBa25G0MKtXrnH4bZX4moEMSDYBVZYlCxGDgeZIiLr2IiIimf/2Q==';
    const jpeg = new Blob([decode(data)], { type: 'image/jpeg' });
    const image = new Image();
    image.src = URL.createObjectURL(jpeg);
    try {
        await image.decode();
        const ref = readImage(image);
        expect(ref.width === 19 && ref.height === 13, 'initial');
        return { name: 'texture', parts: [jpeg], check(output) {
            expect(output.width === ref.width && output.height === ref.height &&
                ref.data.every((c, i) => c === output.data[i]), 'preview');
        } };
    } finally {
        URL.revokeObjectURL(image.src);
    }
}

function encoderFault(win, mode) {
    let observed = 0;
    // Firefox also exposes OffscreenCanvas.toBlob. Exercise the fallback with
    // all native PNG encoders unavailable, then with an explicit encoder failure.
    const offscreen = win.OffscreenCanvas?.prototype;
    const html = win.HTMLCanvasElement.prototype;
    for (const [prototype, key] of [[offscreen, 'convertToBlob'], [offscreen, 'toBlob'], [html, 'toBlob']]) {
        const native = prototype?.[key];
        if (typeof native !== 'function') continue;
        if (mode === 'native') {
            prototype[key] = function (...args) {
                ++observed;
                return Reflect.apply(native, this, args);
            };
        } else if (mode === 'missing') {
            Object.defineProperty(prototype, key, { configurable: true, get() { ++observed; } });
        } else if (mode === 'reject') {
            prototype[key] = key === 'convertToBlob'
                ? async () => { ++observed; throw new win.DOMException('Unavailable', 'EncodingError'); }
                : callback => { ++observed; queueMicrotask(() => callback(null)); };
        }
    }
    return () => expect(observed > 0, 'recovery');
}

export async function imaging(frame, path, id) {
    const visit = () => openPage(frame, { path, lang: 'en' });
    if (id === 'codec') {
        const example = await texture();
        for (const mode of ['native', 'missing', 'reject']) {
            const ui = await visit();
            const verifyFault = encoderFault(ui.win, mode);
            await convert(ui, [example], true);
            verifyFault();
        }
        return;
    }
    expect(['rotation', 'rotation-local', 'color', 'color-local'].includes(id), 'initial');
    await convert(await visit(), id.startsWith('rotation') ? rotations() : colors(), id.endsWith('-local'));
}
