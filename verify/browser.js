import { cases, pages } from './plan.js';
import { start, example } from './locales.js';
import { add, save, readPng, ensure } from './controls.js';
import { picture, verifyPicture } from './entry.js';
import { journeys } from './journeys.js';

async function exercise(item) {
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
    if (status === 'timeout') break;
    if (rows.length === 1 || rows.length % 5 === 0 || rows.length === cases.length) await fetch('/progress/' + rows.length);
}
await fetch('/done', { method: 'POST', body: JSON.stringify(rows) });
