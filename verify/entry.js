import { ensure } from './controls.js';

// Four flat patches have different corners and make flipping detectable.
const patches = [[8, 40, 80], [246, 124, 16], [20, 212, 100], [222, 14, 208]];
async function photograph(chart) {
    const base = document.createElement('canvas');
    base.width = 64;
    base.height = 32;
    const ctx = base.getContext('2d');
    const colors = chart ? [[0,0,0],[255,0,0],[0,255,0],[255,0,255]] : patches;
    colors.forEach((rgb, i) => {
        ctx.fillStyle = 'rgb(' + rgb.join(',') + ')';
        ctx.fillRect(i % 2 * 32, i > 1 ? 16 : 0, 32, 16);
    });
    const jpeg = await new Promise(resolve => base.toBlob(resolve, 'image/jpeg', 1));
    // Some canvas encoders add their own sRGB profile. Keep the encoded scan
    // and strip leading application metadata before assigning a test profile.
    const bytes = new Uint8Array(await jpeg.arrayBuffer());
    let offset = 2;
    while (bytes[offset] === 255 && (bytes[offset + 1] & 240) === 224) {
        const size = bytes[offset + 2] * 256 + bytes[offset + 3];
        ensure(size >= 2 && offset + size + 2 < bytes.length, 'bounds');
        offset += size + 2;
    }
    return new Uint8Array([255,216,...bytes.subarray(offset)]);
}

function orientation(turn) {
    return new Uint8Array([255,225,0,34,69,120,105,102,0,0,77,77,0,42,0,0,0,8,0,1,
        1,18,0,3,0,0,0,1,0,turn,0,0,0,0,0,0]);
}

// A diagnostic ICC profile maps the first channel to neutral lightness.
// The cyan half of the print strip must come out white and the paper black.
// A decoder that ignores the profile cannot match these expectations.
function chartProfile(n) {
    const entries = 2 ** n;
    const tableSize = 52 + 4 * n + 6 * entries + 12;
    const buf = new Uint8Array(176 + tableSize), dv = new DataView(buf.buffer);
    const put = (i, str) => buf.set(new TextEncoder().encode(str), i);
    const word = (i, value) => dv.setUint32(i, value);
    const half = (i, value) => dv.setUint16(i, value);
    function d50(k) { word(k, 0xf6d6); word(k + 4, 65536); word(k + 8, 0xd32d); }
    word(0, buf.length); word(8, 0x02100000);
    put(12, n === 4 ? 'prtrCMYKLab ' : 'scnrRGB Lab ');
    half(24, 2026); half(26, 1); half(28, 1);
    put(36, 'acsp'); d50(68); word(128, 2);
    put(132, 'wtpt'); word(136, 156); word(140, 20);
    put(144, 'A2B0'); word(148, 176); word(152, tableSize);
    put(156, 'XYZ '); d50(164); put(176, 'mft2');
    buf.set([n, 3, 2], 184);
    for (let i = 188; i < 224; i += 16) word(i, 65536);
    half(224, 2); half(226, 2);
    let p = 228;
    const identity = () => { half(p, 0); half(p + 2, 65535); p += 4; };
    for (let c = 0; c < n; c++) identity();
    for (let c = 0; c < entries; c++) {
        half(p, c < entries / 2 ? 0 : 0xff00);
        half(p + 2, 0x8000); half(p + 4, 0x8000); p += 6;
    }
    identity(); identity(); identity();
    ensure(p === buf.length, 'bounds');
    const len = buf.length + 16;
    return new Blob([new Uint8Array([255,226,len >> 8,len & 255]), 'ICC_PROFILE', new Uint8Array([0,1,1]), buf]);
}

// 32 x 16 synthetic print swatch generated from solid colors only.
// convert -size 16x16 xc:white xc:cyan +append -colorspace CMYK -sampling-factor 1x1 -quality 100 -strip jpg:-
const print = '/9j/7gAOQWRvYmUAZAAAAAAC/9sAQwABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEB/9sAQwEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEB/8AAFAgAEAAgBAERAAIRAQMRAQQRAP/EABYAAQEBAAAAAAAAAAAAAAAAAAAKC//EABQQAQAAAAAAAAAAAAAAAAAAAAD/xAAWAQEBAQAAAAAAAAAAAAAAAAAACQr/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADgQBAAIRAxEEAAA/AM/8F/AApgSnb+AATPqsMA4AKYEp2/gAH//Z';
export async function picture({ win }, name, turn = 1, channels = 0, note = '') {
    const data = channels === 4 ? Uint8Array.from(atob(print), ch => ch.charCodeAt(0)) : await photograph(channels);
    const parts = [data.slice(0, 2), orientation(turn)];
    if (note) parts.push(new Uint8Array([255,254,0,note.length + 2]), note);
    if (channels) parts.push(chartProfile(channels));
    parts.push(data.slice(2));
    return new win.File(parts, name, { type: name.toLowerCase().endsWith('.jfif') ? '' : 'image/jpeg' });
}

export function verifyPicture(image, turn) {
    const tall = turn > 4;
    ensure(image.width === (tall ? 32 : 64) && image.height === (tall ? 64 : 32), 'bounds');
    for (let index = 0; index < 4; index++) {
        let u = index % 2 ? 0.75 : 0.25, v = index < 2 ? 0.25 : 0.75;
        if (tall) [u, v] = [v, u];
        if ([2,3,6,7].includes(turn)) u = 1 - u;
        if ([3,4,7,8].includes(turn)) v = 1 - v;
        ensure(image.color(u, v).every((x, k) => Math.abs(x - patches[index][k]) < 10), 'preview');
    }
}
