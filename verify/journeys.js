import { action, download, example, expect, picture, results, save, select, until, visible } from './controls.js';
import { layout, narrow, switchLanguage } from './locales.js';

export async function convert(ui, { extension, method }) {
    const file = await picture(ui, 'pier.' + extension);
    expect(ui.get('Files').accept.split(',').includes('.' + extension), 'controls');
    select(ui, [file], method === 'drop');
    const [row] = await results(ui, 'ready');
    expect(row.querySelector('.image-name').textContent === file.name && !visible(ui.get('DownloadAll')), 'selection');
    await save(ui, row, 'pier.png');
}

function crc32(bytes) {
    let n = 0xffffffff;
    for (const byte of bytes) {
        n ^= byte;
        for (let i = 0; i < 8; i++) n = (n >>> 1) ^ (n & 1 ? 0xedb88320 : 0);
    }
    return ~n >>> 0;
}

// Read the ZIP directory and its referenced local records independently.
// Compare every stored byte with the corresponding decoded single download.
function checkArchive(bytes, expected) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const short = i => view.getUint16(i, true);
    const long = i => view.getUint32(i, true);
    const text = (i, n) => new TextDecoder().decode(bytes.subarray(i, i+n));
    const end = bytes.length - 22;
    expect(long(end) === 0x06054b50 && short(end + 20) === 0 &&
        short(end + 8) === expected.size && short(end + 10) === expected.size, 'selection');
    let directory = long(end + 16), offset = 0;
    expect(directory + long(end + 12) === end, 'bounds');
    for (let i = 0; i < short(end + 10); i++) {
        expect(long(directory) === 0x02014b50 && long(directory + 42) === offset &&
            long(offset) === 0x04034b50, 'bounds');
        const name = text(directory + 46, short(directory + 28));
        const file = expected.get(name);
        expect(file && text(offset + 30, short(offset + 26)) === name, 'selection');
        const start = offset + 30 + short(offset + 26) + short(offset + 28);
        const length = long(directory + 24);
        expect(short(directory + 10) === 0 && short(offset + 8) === 0 &&
            [long(directory + 20), long(offset + 18), long(offset + 22), file.length].every(n => n === length), 'bounds');
        const stored = bytes.subarray(start, start + length);
        const crc = crc32(stored);
        expect(crc === long(directory + 16) && crc === long(offset + 14) &&
            file.every((b,k) => b === stored[k]), 'preview');
        expected.delete(name);
        offset = start + length;
        directory += 46 + short(directory + 28) + short(directory + 30) + short(directory + 32);
    }
    expect(!expected.size && directory === end && offset === long(end + 16), 'selection');
}

async function batch(ui) {
    const first = await picture(ui, 'lake.jpg');
    const second = await picture(ui, 'lake.jpeg', true);
    const broken = new ui.win.File([first.slice(0, 30)], 'lake.jfif', { type:first.type });
    select(ui, [broken, first, second], true);
    const [bad, a, b] = await results(ui, 'error', 'ready', 'ready');
    expect(bad.querySelector('.image-message').textContent.includes('could not be opened'), 'recovery');
    const one = await save(ui, a, 'lake.png');
    const two = await save(ui, b, 'lake (2).png', true);
    const zip = await download(ui, ui.get('DownloadAll'), 'converted-pngs.zip');
    checkArchive(zip, new Map([['lake.png', one], ['lake (2).png', two]]));
    action(bad, 'remove').click();
    const [kept, other] = await results(ui, 'ready', 'ready');
    expect(visible(ui.get('DownloadAll')), 'controls');
    action(other, 'remove').click();
    await results(ui, 'ready');
    expect(!visible(ui.get('DownloadAll')), 'controls');
    await save(ui, kept, 'lake.png');
    action(kept, 'remove').click();
    expect(!ui.rows().length && visible(ui.get('Sample')) && !visible(ui.get('Handoff')), 'reset');
}

async function stop(ui) {
    select(ui, [await picture(ui, 'blue.jpg'), await picture(ui, 'sun.jpeg', true)]);
    const cancel = ui.get('Cancel');
    expect(visible(cancel) && !cancel.disabled && ui.rows().map(r => r.dataset.state).join() === 'converting,queued', 'initial');
    cancel.click();
    const [first, second] = await results(ui, 'cancelled', 'cancelled');
    expect(!visible(cancel) && [first, second].every(r => r.querySelector('.image-message').textContent.includes('Stopped')), 'recovery');
    action(second, 'retry').click();
    const [stopped, ready] = await results(ui, 'cancelled', 'ready');
    await save(ui, ready, 'sun.png', true);
    action(stopped, 'retry').click();
    const [a, b] = await results(ui, 'ready', 'ready');
    await save(ui, a, 'blue.png');
    await save(ui, b, 'sun.png', true);
    ui.get('Clear').click();
    expect(!ui.rows().length && visible(ui.get('Sample')), 'reset');
}

async function limits(ui) {
    const { win, get, rows } = ui;
    const original = await picture(ui, 'island.jpg');
    select(ui, [original]);
    await results(ui, 'ready');
    // Change just the JPEG frame header to exercise dimension validation
    // without allocating a large image. The accepted original is the control.
    const image = new Uint8Array(await original.arrayBuffer());
    const start = image.findIndex((b,i) => b === 255 && [192,193,194].includes(image[i+1]));
    expect(start >= 2, 'initial');
    const resized = (width, height) => {
        const copy = image.slice(), view = new DataView(copy.buffer);
        view.setUint16(start + 5, height);
        view.setUint16(start + 7, width);
        return new win.File([copy], 'dimensions.jpg', { type:original.type });
    };
    const block = new win.Blob([new Uint8Array(1024 * 1024)]);
    const oversized = new win.File([original, ...Array(50).fill(block)], 'large.jpg', { type:original.type });
    select(ui, [oversized, resized(16385, 19), resized(6000, 4001), resized(0, 19)]);
    const list = await results(ui, 'ready', 'rejected', 'rejected', 'rejected', 'error');
    for (const [i, message] of ['50 MB', '16,384 pixels', '24 megapixels', 'could not be opened'].entries()) {
        expect(list[i + 1].querySelector('.image-message').textContent.includes(message), 'bounds');
    }
    await save(ui, list[0], 'island.png');
    // Stop the accepted queue immediately, leaving exactly 100 rows.
    select(ui, Array(100 - list.length).fill(original));
    expect(rows().length === 100 && visible(get('Cancel')), 'bounds');
    get('Cancel').click();
    select(ui, [original]);
    expect(rows().length === 100 && visible(get('Error')) && get('Error').textContent.includes('100 files'), 'bounds');
    action(rows().at(-1), 'remove').click();
    expect(rows().length === 99, 'bounds');
    select(ui, [await picture(ui, 'shore.jpg', true)]);
    await until(() => rows().length === 100 && rows().at(-1).dataset.state === 'ready', 'recovery');
    expect(!visible(get('Error')), 'recovery');
    await save(ui, rows()[0], 'island.png');
    await save(ui, rows().at(-1), 'shore.png', true);
}

async function short(ui) {
    const { doc, get, win } = ui;
    for (const [width, height, sample] of [[320, 480, true], [640, 320, false]]) {
        await layout(ui, width, height);
        const trigger = get(sample ? 'Sample' : 'Choose');
        trigger.focus();
        expect(doc.activeElement === trigger, 'controls');
        if (sample) trigger.click();
        else select(ui, [await picture(ui, 'coast.jpg')]);
        const [row] = await results(ui, 'ready');
        const button = action(row, 'download');
        await until(() => {
            const box = button.getBoundingClientRect();
            const target = doc.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
            return box.top >= 0 && box.bottom <= win.innerHeight + 1 && button.contains(target);
        }, 'layout');
        expect(doc.activeElement === get('Choose'), 'controls');
        button.focus({ preventScroll:true });
        expect(doc.activeElement === button, 'controls');
        if (sample) await download(ui, button, 'example.png');
        else await save(ui, row, 'coast.png');
        action(row, 'remove').click();
        expect(!ui.rows().length && doc.activeElement === get('Choose'), 'reset');
    }
}

async function privacy(ui) {
    const { win, doc, get } = ui;
    const masked = node => node.closest('[data-clarity-mask=true]');
    const html = await (await fetch(win.location.pathname)).text();
    const initial = new DOMParser().parseFromString(html, 'text/html');
    for (const surface of [initial, doc]) {
        for (const id of ['Files','Error','Status','RowTemplate']) {
            expect(masked(surface.getElementById('image' + id)), 'controls');
        }
        const template = surface.getElementById('imageRowTemplate').content;
        expect(masked(template.querySelector('.image-name')) && masked(template.querySelector('img')), 'controls');
    }
    const events = () => win.dataLayer.filter(item => item[0] === 'event');
    await example(ui);
    expect(events().length === 0 && !visible(get('Handoff')), 'events');
    const marker = 'limeframe72', comment = 'embertext36';
    const file = await picture(ui, marker + '.jpg');
    const body = new TextEncoder().encode(comment);
    const marked = new win.File([file.slice(0,2), new Uint8Array([255,254,0,body.length+2]), body, file.slice(2)],
        file.name, { type:file.type });
    const start = win.performance.now();
    select(ui, [marked, await picture(ui, 'harbor.jpeg', true)]);
    const [a,b] = await results(ui, 'ready', 'ready');
    expect(visible(get('Handoff')) && a.querySelector('.image-name').textContent === marked.name, 'sync');
    for (const row of [a,b]) for (const field of ['.image-name','.image-meta','.image-message','.image-warning','img']) {
        expect(masked(row.querySelector(field)), 'controls');
    }
    await save(ui, a, marker + '.png');
    await download(ui, get('DownloadAll'), 'converted-pngs.zip');
    const allowed = [['tool_engaged','choose_files'], ['tool_success','convert_png'],
        ['file_downloaded','png'], ['file_downloaded','zip']];
    const actual = events();
    expect(actual.length === allowed.length, 'events');
    for (const [i, [name, action]] of allowed.entries()) {
        const event = actual[i], fields = event[2];
        expect(event.length === 3 && event[1] === name && fields.tool_id === 'jpg_to_png' &&
            fields.action === action && (i !== 0 || fields.input_mode === 'file') &&
            Object.keys(fields).sort().join() === (i ? 'action,tool_id' : 'action,input_mode,tool_id'), 'events');
    }
    const entries = win.performance.getEntriesByType('resource').filter(r => r.startTime >= start);
    const exposed = JSON.stringify([win.dataLayer, entries.map(entry => entry.name)]);
    expect(!exposed.includes(marker) && !exposed.includes(comment) && !entries.some(e =>
        ['beacon','xmlhttprequest'].includes(e.initiatorType) || new URL(e.name).origin !== win.location.origin), 'events');
}

export const journeys = { example, batch, stop, limits, short, privacy, narrow, switch:switchLanguage };
