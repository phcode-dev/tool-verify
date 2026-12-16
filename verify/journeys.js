import { expect, outline, pause, until } from './controls.js';
import { layout } from './locales.js';

function pngWithLength(bytes, target) {
    // Insert one private ancillary chunk directly before IEND. This keeps
    // the image decodable while varying file size independently of pixels.
    const end = bytes.length - 12;
    const extra = target - bytes.length;
    const array = new Uint8Array(target);
    array.set(bytes.subarray(0, end));
    const view = new DataView(array.buffer);
    view.setUint32(end, extra - 12);
    array.set([112, 113, 84, 97], end + 4);
    const table = Uint32Array.from({ length: 256 }, (_, n) => {
        for (let b = 8; b; b--) n = (n >>> 1) ^ (n & 1 ? 0xedb88320 : 0);
        return n;
    });
    let crc = 0xffffffff;
    for (let i = end + 4; i < end + extra - 4; i++) crc = (crc >>> 8) ^ table[(crc ^ array[i]) & 255];
    view.setUint32(end + extra - 4, ~crc);
    array.set(bytes.subarray(end), end + extra);
    return array;
}

async function picture(type = 'png', size) {
    // An 8 by 5 turquoise rectangle. Safari cannot export WebP from canvas.
    if (type === 'webp') return Uint8Array.from(atob('UklGRjYAAABXRUJQVlA4ICoAAACQAQCdASoIAAUAAgA0JaACdLoAA5gA/upl/1ERBSWpf/Owf2b+9HgAAAA='), s => s.charCodeAt(0));
    const canvas = document.createElement('canvas');
    canvas.width = 8;
    canvas.height = 5;
    const brush = canvas.getContext('2d');
    brush.fillStyle = '#1b8892';
    brush.fillRect(0, 0, 8, 5);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/' + type));
    expect(blob?.type === 'image/' + type, 'preview');
    const bytes = new Uint8Array(await blob.arrayBuffer());
    return size ? pngWithLength(bytes, size) : bytes;
}

async function loadPicture(ui, type, data, drop = false, invalid = false) {
    const { get, win } = ui;
    const file = new win.File([data], 'paint.' + type, { type: 'image/' + type });
    const tx = new win.DataTransfer();
    tx.items.add(file);
    const src = get('Image').src;
    if (drop) {
        const event = new win.Event('drop', { bubbles:true, cancelable:true });
        Object.defineProperty(event, 'dataTransfer', { value:tx });
        expect(!get('Image').dispatchEvent(event), 'events');
    } else {
        get('File').files = tx.files;
        get('File').dispatchEvent(new win.Event('change', { bubbles:true }));
        expect(!get('File').value, 'controls');
    }
    await until(() => !get('Stage').hasAttribute('aria-busy'), 'preview');
    if (invalid) {
        expect(get('Error').textContent === get('BadFile').textContent &&
            get('Error').textContent && get('Image').src === src, 'recovery');
        return;
    }
    const img = get('Image');
    expect(!get('Error').textContent && !get('Sample').hidden && get('Formats').hidden &&
        img.src.startsWith('blob:') && img.src !== src, 'preview');
    await img.decode();
    expect(img.naturalWidth === 8 && img.naturalHeight === 5, 'preview');
}

export async function replacePhoto(ui, strings) {
    const { get, doc } = ui;
    const before = get('Image').src;
    await loadPicture(ui, 'png', await picture());
    await layout(ui, 320);
    if (strings) {
        expect(get('Sample').textContent.trim() === strings.CLIP_SAMPLE, 'translation');
        await loadPicture(ui, 'webp', new Uint8Array([4,5]), true, true);
        expect(get('Error').textContent === strings.CLIP_BAD_FILE, 'translation');
        await layout(ui, 320);
    }
    get('Sample').click();
    expect(get('Image').src === before && get('Sample').hidden && !get('Formats').hidden &&
        !get('Error').textContent && doc.activeElement === get('Open'), 'recovery');
}

async function localPictures(ui) {
    const { doc, get, win } = ui;
    const initial = get('Image').src;
    const masked = ['Image', 'File', 'Stage', 'Point', 'X', 'Y', 'Css'];
    expect(masked.every(k => get(k).closest('[data-clarity-mask=true]')), 'controls');
    ui.shape('triangle');
    ui.key(0, 'ArrowDown');
    const start = win.performance.now();
    for (const ext of ['webp', 'jpeg', 'png']) {
        const data = await picture(ext);
        for (const drop of [true, false]) {
            await loadPicture(ui, ext, data, drop);
            ui.check('50,1 100,100 0,100');
        }
    }
    const final = get('Image').src;
    get('Reset').click();
    ui.check(outline.triangle);
    expect(get('Image').src === final, 'reset');
    get('Sample').click();
    expect(get('Image').src === initial && !doc.querySelector('textarea'), 'recovery');
    expect(!win.performance.getEntriesByType('resource').some(r => r.startTime > start &&
        (r.name.includes('paint.') || ['fetch','xmlhttprequest','beacon'].includes(r.initiatorType))), 'events');
}

async function rejectFiles(ui) {
    const max = 10485760;
    ui.shape('banner');
    await loadPicture(ui, 'png', await picture('png', max));
    const invalid = [
        ['png', await picture('png', max + 1)],
        ['gif', Uint8Array.from(atob('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=='), c => c.charCodeAt(0))],
        ['webp', new Uint8Array([5, 9, 0])]
    ];
    for (const [kind, data] of invalid) {
        await loadPicture(ui, kind, data, kind !== 'png', true);
        ui.check(outline.banner);
        await loadPicture(ui, 'jpeg', await picture('jpeg'));
        ui.check(outline.banner);
    }
}

// Exercise browser clipboard outcomes without modifying the system clipboard.
async function clipboardCase(ui, denied) {
    const { get, clipboard, doc, win } = ui;
    await ui.copy();
    ui.shape('banner');
    const css = ui.check(outline.banner);
    const attempts = [], fallback = [];
    clipboard(denied ? async value => { attempts.push(value); throw Error('denied'); } : null);
    doc.execCommand = method => {
        const box = doc.querySelector('textarea[readonly]');
        fallback.push([method, box?.dataset.clarityMask, box?.value.slice(box.selectionStart, box.selectionEnd)]);
        return !denied;
    };
    const button = get('Copy');
    button.focus();
    button.click();
    await until(() => get('Status').textContent === get(denied ? 'Blocked' : 'Copied').textContent, 'copy');
    expect(fallback.length === 1 && fallback[0].join('|') === 'copy|true|' + css && !doc.querySelector('textarea'), 'copy');
    if (denied) expect(attempts.length === 1 && attempts[0] === css && win.getSelection().toString() === css &&
        doc.activeElement === button, 'selection');
    ui.shape('arrow');
    clipboard();
    await ui.copy();
    if (!denied) return;
    let reject;
    clipboard(() => new Promise((_, fail) => { reject = fail; }));
    button.click();
    ui.shape('triangle');
    clipboard();
    await ui.copy();
    get('Y').focus();
    reject(Error('late'));
    await pause(20);
    expect(fallback.length === 1 && doc.activeElement === get('Y') &&
        get('Status').textContent === get('Copied').textContent, 'recovery');
}

// Scripted pointer events have no active hardware pointer to capture. Model
// that browser boundary on the test handle only. Verify the capture request
// and drive the editor via its public events, including motion past the image.
function grab(ui, index, inset = 0) {
    const node = ui.dots()[index];
    const target = node.getBoundingClientRect();
    const box = ui.get('Image').getBoundingClientRect();
    const pointerId = 37;
    let captured;
    node.setPointerCapture = value => { captured = value; };
    const send = (kind, dx = 0, dy = 0) => {
        const event = new ui.win.PointerEvent('pointer' + kind, {
            pointerType:'touch', pointerId, isPrimary:true, bubbles:true,
            button:0, buttons:kind === 'up' ? 0 : 1,
            clientX:Math.round(target.left + target.width / 2 + inset) + dx,
            clientY:Math.round(target.top + target.height / 2) + dy
        });
        node.dispatchEvent(event);
    };
    send('down');
    expect(captured === pointerId, 'events');
    return { send, box };
}

function corners(ui) {
    const { send, box } = grab(ui, 2);
    send('move', -Math.round(box.width * 0.35), Math.round(box.height * 0.22));
    ui.check('25,0 75,0 65,72 75,100 25,100 0,50');
    send('up', -Math.ceil(box.width * 1.2), Math.ceil(box.height));
    send('move', 0, 0);
    ui.check('25,0 75,0 0,100 75,100 25,100 0,50');
}

async function grip(ui) {
    await layout(ui, 320);
    for (const offset of [0, -13]) {
        const { send, box } = grab(ui, 0, offset);
        send('move', 1, 1);
        ui.check(outline.hexagon);
        send('move', Math.round(box.width * 0.31), Math.round(box.height * 0.23));
        ui.check('56,23 75,0 100,50 75,100 25,100 0,50');
        send('cancel');
        send('move', -44, -50);
        ui.check('56,23 75,0 100,50 75,100 25,100 0,50');
        ui.get('Reset').click();
        ui.check(outline.hexagon);
    }
    const { send, box } = grab(ui, 0, 10);
    send('up', Math.round(box.width * 0.2), Math.round(box.height * 0.1));
    ui.check('45,10 75,0 100,50 75,100 25,100 0,50');
}

export const journeys = {
    corners, grip,
    nudge(ui) {
        ui.key(1, 'ArrowLeft');
        ui.key(1, 'ArrowDown', true);
        ui.check('25,0 74,10 100,50 75,100 25,100 0,50');
        ui.field('Y', 100);
        ui.check('25,0 74,100 100,50 75,100 25,100 0,50');
        ui.get('Reset').click();
        ui.check(outline.hexagon);
    },
    subdivide(ui) {
        ui.select(6);
        ui.get('Add').click();
        ui.check(outline.hexagon + ' 13,25');
        ui.field('X', 32);
        ui.check(outline.hexagon + ' 32,25');
        ui.get('Remove').click();
        ui.check(outline.hexagon);
        ui.select(1);
        ui.get('Add').click();
        ui.check('25,0 50,0 75,0 100,50 75,100 25,100 0,50');
    },
    capacity(ui) {
        const add = ui.get('Add'), remove = ui.get('Remove');
        ui.shape('triangle');
        expect(remove.disabled, 'bounds');
        remove.click();
        ui.key(1, 'ArrowRight', true);
        ui.key(1, 'ArrowDown');
        ui.check(outline.triangle);
        ui.shape('star');
        for (let count = 10; count < 16; count++) {
            ui.select(count);
            expect(!add.disabled, 'bounds');
            add.click();
            expect(ui.dots().length === count + 1, 'sync');
        }
        expect(add.disabled, 'bounds');
        add.click();
        expect(ui.dots().length === 16, 'bounds');
        remove.click();
        expect(ui.dots().length === 15 && !add.disabled, 'recovery');
        ui.get('Reset').click();
        ui.check(outline.star);
    },
    'local-pictures': localPictures,
    'reject-files': rejectFiles,
    'compat-copy': ui => clipboardCase(ui, false),
    'manual-copy': ui => clipboardCase(ui, true),
    async resize(ui) {
        ui.shape('star');
        ui.format('wide');
        for (const w of [320, 390, 844, 860, 861, 1280]) {
            await layout(ui, w, w === 844 ? 390 : 800);
            ui.key(0, 'ArrowLeft');
            ui.check(outline.star.replace(/^50/, '49'));
            ui.key(0, 'ArrowRight');
            ui.check(outline.star);
        }
    },
    async 'finger-space'(ui) {
        await layout(ui, 320);
        let requested = false;
        ui.get('File').addEventListener('click', event => {
            event.preventDefault();
            requested = true;
        }, { once:true });
        ui.get('Open').click();
        expect(requested, 'controls');
        await replacePhoto(ui);
        await layout(ui, 320);
    },
    async stacked(ui) {
        await layout(ui, 320);
        ui.shape('diamond');
        ui.format('wide');
        ui.select(2);
        ui.field('X', 0);
        ui.check('50,0 0,50 50,100 0,50');
        ui.select(4);
        const front = ui.dots()[3];
        front.scrollIntoView({ block:'center', behavior:'instant' });
        await new Promise(resolve => requestAnimationFrame(resolve));
        const box = front.getBoundingClientRect();
        expect(ui.doc.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2) === front, 'selection');
        ui.field('X', 31);
        ui.check('50,0 0,50 50,100 31,50');
        ui.get('Reset').click();
        ui.check(outline.diamond);
        expect(ui.get('Stage').getBoundingClientRect().width > ui.get('Stage').getBoundingClientRect().height, 'reset');
    }
};
