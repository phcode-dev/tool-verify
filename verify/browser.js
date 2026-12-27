import { waitForHold } from './navigation.js';
import { cases, pages } from './plan.js';
import { start, example } from './locales.js';
import { submit, waitFor, add, save, readPng, ensure } from './controls.js';
import { picture, verifyPicture } from './entry.js';
import { journeys } from './journeys.js';


// Select a synthetic image before the page's own translated labels arrive.
// Keep the finished row and check it again after the page dictionary loads.
async function earlyFile() {
    const page = pages.find(p => p.lang === 'es');
    const frame = document.querySelector('iframe');
    const previous = frame.contentDocument;
    localStorage.removeItem('phcode-language');
    const opening = start(page);
    await waitForHold(0, 20000);
    let row;
    try {
        await waitFor(() => frame.contentDocument !== previous &&
            frame.contentDocument?.querySelector('#imageChoose:enabled'), 'controls');
        const doc = frame.contentDocument;
        const ui = { win: doc.defaultView, el: id => doc.getElementById(id) };
        ensure(!doc.querySelector('button.language-option'), 'initial');
        submit(ui, [await picture(ui, 'forest.trail.jpg', 8)]);
        await waitFor(() => (row = doc.querySelector('#imageList [data-state="ready"]')), 'selection');
        ensure(!doc.querySelector('button.language-option'), 'initial');
    } finally {
        ensure((await fetch('/resume/0')).status === 204, 'navigation');
    }
    const ui = await opening;
    ensure(ui.rows('ready')[0] === row, 'recovery');
    const response = await fetch(pages[0].delays[0]);
    ensure(response.ok, 'translation');
    const words = (await response.json()).strings;
    ensure(row.querySelector('.image-message').textContent === words.WEBP_READY, 'labels');
    ensure(ui.el('imageStatus').textContent.trim() === words.WEBP_COMPLETE_ONE, 'labels');
    ensure(ui.button('download', row).textContent.trim() === words.WEBP_DOWNLOAD, 'labels');
    await verifyPicture(await readPng(await save(ui, 'forest.trail.png')), 8);
    ensure(!ui.win.performance.getEntriesByType('resource').some(entry =>
        /^\/strings\/translated\/(?!languages\.json)[a-z-]+\.json$/i.test(new URL(entry.name).pathname)), 'events');
    ensure(!ui.errors.length, 'browser');
}

async function exercise(item) {
    if (item.id === 'early-image') return earlyFile();
    const ui = await start(item.page || pages[0]);
    if (item.page) await example(ui, item.page.lang);
    else if (item.method) {
        const name = 'summer.pier.' + item.ext;
        const angle = item.method === 'browse' ? 8 : 6;
        await add(ui, [await picture(ui, name, angle)], item.method);
        await verifyPicture(await readPng(await save(ui, 'summer.pier.png')), angle);
    } else {
        await journeys[item.id](ui);
    }
    ensure(!ui.errors.length, 'browser');
}

const rows = [];
for (const item of cases) {
    let timer, status = 'pass';
    try {
        await Promise.race([exercise(item), new Promise((_, reject) => {
            timer = setTimeout(() => reject(Error('timeout')), 42000);
        })]);
    } catch (error) {
        status = error?.message && error.message !== 'pass' ? error.message : 'browser';
    } finally {
        clearTimeout(timer);
    }
    rows.push({ id: item.id, status });
    // A failed case can leave a resource held. Report that failure before later checks wait on it.
    if (status !== 'pass') break;
    if (rows.length === 1 || rows.length % 5 === 0 || rows.length === cases.length) await fetch('/progress/' + rows.length);
}
await fetch('/done', { method: 'POST', body: JSON.stringify(rows) });
