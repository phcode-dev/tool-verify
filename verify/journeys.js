import { add, archive, ensure, pauseLayout, readPng, save, shown, submit, waitFor } from './controls.js';
import { picture, verifyPicture } from './entry.js';
import { labels } from './locales.js';

async function shortDisplay(ui) {
    const { win, rows, el, button, resize } = ui;
    for (const [width, height] of [[320,568],[844,390]]) {
        await resize(width, height);
        const sample = el('imageSample');
        const bounds = sample.getBoundingClientRect();
        ensure(bounds.top < height && bounds.bottom > 0, 'initial');
        // A tap can start while the last few pixels are below the viewport.
        if (bounds.bottom > height) win.scrollBy({ top: Math.ceil(bounds.bottom - height), behavior: 'instant' });
        sample.click();
        await waitFor(() => rows('ready').length === 1, 'selection');
        await pauseLayout(win);
        const primary = button('download').getBoundingClientRect();
        ensure(primary.top >= 0 && primary.bottom <= height + 1 && primary.height >= 44, 'layout');
        ensure(el('imageChoose').getBoundingClientRect().bottom > 0 && !shown(el('imageClear')), 'controls');
        button('remove').click();
        ensure(rows().length === 0 && ui.doc.activeElement === el('imageChoose'), 'reset');
    }
    await resize(844, 240);
    ensure(el('imageChoose').getBoundingClientRect().top >= 240, 'initial');
    await add(ui, [await picture(ui,'bay.jpg')]);
    ensure(win.scrollY === 0, 'alignment');
}

async function translated(ui) {
    await add(ui, [await picture(ui,'tree.jpg')]);
    for (const lang of ['fr','pt-br','ml','ar']) {
        await ui.change(lang);
        await labels(ui, lang);
        for (const width of [320, 390, 780]) {
            await ui.resize(width, 650);
            ensure(ui.doc.documentElement.scrollWidth <= width + 1, 'overflow');
            for (const el of [ui.el('imageChoose'), ui.button('download'), ui.button('remove')]) {
                const r = el.getBoundingClientRect();
                ensure(r.left >= -1 && r.right <= width + 1 && r.height >= 44 && r.width >= 44, 'layout');
                ensure(el.scrollWidth <= el.clientWidth + 1, 'wrapping');
            }
        }
    }
}

async function keep(ui) {
    await add(ui, [await picture(ui,'lake.morning.jfif', 7)]);
    const src = ui.rows()[0].querySelector('img').src;
    for (const lang of ['de','ar']) {
        await ui.change(lang);
        ensure(ui.rows('ready').length === 1 && ui.rows()[0].querySelector('img').src === src, 'active-language');
        ensure(ui.rows()[0].querySelector('.image-name').textContent === 'lake.morning.jfif', 'labels');
        ensure(ui.doc.documentElement.dir === (lang === 'ar' ? 'rtl' : 'ltr'), 'language');
        await labels(ui, lang);
    }
    verifyPicture(await readPng(await save(ui, 'lake.morning.png')), 7);
    ui.button('remove').click();
    ensure(shown(ui.el('imageSample')), 'reset');
}

async function mix(ui) {
    ui.el('imageSample').click();
    await waitFor(() => ui.rows('ready').length === 1, 'selection');
    const files = [await picture(ui, 'post.jpg', 5), new ui.win.File(['bad'], 'missing.jpg', { type:'image/jpeg' }),
        await picture(ui, 'post.jfif', 4)];
    await add(ui, files, 'drop', 2);
    ensure(ui.rows('error').length === 1 && ui.rows().length === 3, 'recovery');
    const saved = await archive(ui);
    ensure(saved.size === 2, 'labels');
    verifyPicture(await readPng(saved.get('post.png')), 5);
    verifyPicture(await readPng(saved.get('post (2).png')), 4);
    ui.el('imageClear').click();
    ensure(ui.rows().length === 0 && shown(ui.el('imageSample')), 'reset');
}

async function interrupt(ui) {
    const { win, rows, el, button } = ui;
    const Native = win.Worker;
    let stopped = 0;
    // Hold the first queued job in this frame until the visitor cancels.
    win.Worker = class {
        postMessage() {}
        terminate() { stopped++; }
    };
    const files = [await picture(ui, 'sign.jpg', 2), await picture(ui, 'sign.jpeg', 6)];
    submit(ui, files);
    await waitFor(() => shown(el('imageCancel')) && rows('converting').length === 1, 'controls');
    el('imageCancel').click();
    await waitFor(() => rows('cancelled').length === 2 && stopped > 0, 'reset');
    win.Worker = Native;
    button('retry', rows()[1]).click();
    await waitFor(() => rows('ready').length === 1, 'recovery');
    ensure(rows('cancelled').length === 1, 'reset');
    verifyPicture(await readPng(await save(ui, 'sign.png', button('download', rows()[1]))), 6);
    button('retry', rows()[0]).click();
    await waitFor(() => rows('ready').length === 2, 'recovery');
    const result = await archive(ui);
    verifyPicture(await readPng(result.get('sign.png')), 6);
    verifyPicture(await readPng(result.get('sign (2).png')), 2);
    el('imageClear').click();
}

async function quantity(ui) {
    const file = await picture(ui, 'desk.jpg');
    await add(ui, [file]);
    submit(ui, Array.from({length:100}, (_, i) => new ui.win.File([file], i+'.jpg', {type:'image/jpeg'})));
    await waitFor(() => ui.el('imageError').textContent.includes('100'), 'bounds');
    ensure(ui.rows().length === 1, 'recovery');
    const bytes = new Uint8Array(await file.arrayBuffer());
    const at = bytes.findIndex((value,i) => value === 255 && [192,193,194].includes(bytes[i+1]));
    ensure(at > 0, 'initial');
    bytes.set([0x13,0x88,0x13,0x88], at + 5);
    submit(ui, [new ui.win.File([bytes], 'dimensions.jpg', {type:'image/jpeg'})]);
    await waitFor(() => ui.rows('error').length === 1, 'bounds');
    verifyPicture(await readPng(await save(ui,'desk.png')), 1);
}

async function cameras(ui, inline) {
    if (inline) { ui.win.Worker = undefined; ui.win.createImageBitmap = undefined; }
    const batch = await Promise.all(Array.from({length:8}, (_,i) => picture(ui,'pose'+i+'.jpg',i+1)));
    await add(ui,batch);
    const shots = await archive(ui);
    ensure(shots.size === 8, 'bounds');
    for (let i=0;i<8;i++) verifyPicture(await readPng(shots.get('pose'+i+'.png')),i+1);
}

async function calibration(ui, inline) {
    if (inline) ui.win.Worker = undefined;
    await add(ui, [await picture(ui, 'screen.jpg',1,3), await picture(ui,'paper.jpg',1,4),
        await picture(ui,'poster.jpg',6,4)]);
    const outputs = await archive(ui);
    ensure(outputs.size === 3, 'bounds');
    for (const [name,w,h] of [['screen',64,32],['paper',32,16],['poster',16,32]]) {
        const image = await readPng(outputs.get(name + '.png'));
        ensure(image.width === w && image.height === h, 'bounds');
        for (const x of [0.25,0.75]) for (const y of [0.25,0.75]) {
            const gray = (w < h ? y : x) < .5 ? 0 : 255;
            ensure(image.color(x,y).every(c => Math.abs(c-gray) <= 4), 'preview');
        }
    }
}

async function privacy(ui) {
    const { win, doc } = ui;
    const tag = 'frost-742', note = 'event-368';
    const log = [];
    const request = win.fetch.bind(win);
    win.fetch = (url, opts) => {
        log.push([url?.url || String(url), opts?.method, opts?.body]);
        return request(url, opts);
    };
    await add(ui,[await picture(ui,tag+'.jpeg',2,0,note),await picture(ui,'dune.jpg')]);
    const pixels = await save(ui, tag+'.png');
    verifyPicture(await readPng(pixels),2);
    const fields = ['#imageFiles','#imageStatus','#imageError','.image-details','.image-preview'];
    for (const key of fields) {
        const list = [...doc.querySelectorAll(key)];
        ensure(list.length && list.every(el => el.closest('[data-clarity-mask="true"]')), 'controls');
    }
    const events = (win.dataLayer || []).map(item => Array.from(item)).filter(e => e[0] === 'event');
    for (const name of ['tool_engaged','tool_success','file_downloaded']) {
        ensure(events.filter(e => e[1] === name).length === 1, 'events');
    }
    const records = JSON.stringify([events,log,win.performance.getEntriesByType('resource').map(e=>e.name)]);
    ensure(!records.includes(tag) && !records.includes(note) && !new TextDecoder().decode(pixels).includes(note), 'events');
    ensure(log.every(([,method,body]) => (!method || method === 'GET') && !body), 'events');
}

async function backup(ui) {
    const { win } = ui;
    win.Worker = undefined;
    win.OffscreenCanvas = undefined;
    let attempts = 0;
    win.HTMLCanvasElement.prototype.toBlob = function(done) { attempts++; done(null); };
    await add(ui, [await picture(ui,'cloud.jpeg',8)]);
    ensure(attempts >= 1, 'recovery');
    verifyPicture(await readPng(await save(ui, 'cloud.png')),8);
}

// Synthetic 12 × 9 RGB PNG. The still image is blue. Both animation frames
// have separate data chunks, one green and one orange.
async function coverColor(ui) {
    const body = 'iVBORw0KGgoAAAANSUhEUgAAAAwAAAAJCAIAAACJ2loDAAAACGFjVEwAAAACAAAAAPONk3AAAAATSURBVHicYxBzqSSIGEYVEaUIAL/6WQWNiwe8AAAAGmZjVEwAAAAAAAAADAAAAAkAAAAAAAAAAAABAAoAAKLdbGgAAAAXZmRBVAAAAAF4nGMImKZBEDGMKiJKEQAr53Hplsa5FAAAABpmY1RMAAAAAgAAAAwAAAAJAAAAAAAAAAAAAQAKAABPS7+BAAAAF2ZkQVQAAAADeJxjeBMgRxAxjCoiShEATZKR+cf3sKEAAAAASUVORK5CYII=';
    const data = Uint8Array.from(atob(body), c => c.charCodeAt(0));
    const file = new ui.win.File([data], 'signal.png', { type: 'image/png' });
    await add(ui, [file], 'drop');
    const note = ui.rows('ready')[0].querySelector('.image-warning');
    ensure(shown(note) && /still image/i.test(note.textContent), 'labels');
    const bytes = await save(ui, 'signal.png');
    const image = await readPng(bytes);
    ensure(image.width === 12 && image.height === 9, 'preview');
    for (const at of [0.1, 0.5, 0.9]) {
        ensure(image.color(at, at).join() === '22,68,121', 'preview');
    }
    ensure(!new TextDecoder('latin1').decode(bytes).includes('acTL'), 'preview');
}

export const journeys = {
    'cover-color': coverColor,
    'short-display':shortDisplay, 'translated-buttons':translated, 'keep-draft':keep, deduplicate:mix,
    interrupt, quantity, camera:ui=>cameras(ui,false), 'camera-inline':ui=>cameras(ui,true),
    calibration:ui=>calibration(ui,false), 'calibration-inline':ui=>calibration(ui,true),
    'local-data':privacy, 'backup-writer':backup
};
