import { imaging } from './entry.js';
import { cases, pages } from './plan.js';
import { convert, journeys } from './journeys.js';
import { narrow, openPage, translatedPage } from './locales.js';

const frame = document.querySelector('iframe');
async function check(item) {
    if (item.imaging) return imaging(frame, pages[0].path, item.id);
    const ui = await openPage(frame, item.page || pages[0]);
    if (item.page) {
        await translatedPage(ui, item.page.lang);
        return narrow(await openPage(frame, pages[0]), pages.indexOf(item.page));
    }
    if (item.method) return convert(ui, item);
    return journeys[item.id](ui);
}

const results = [];
for (const item of cases) {
    let timer, status = 'pass';
    try {
        await Promise.race([check(item), new Promise((_, reject) => {
            timer = setTimeout(() => reject(Error('timeout')), 30000);
        })]);
    } catch (error) {
        status = error?.message && error.message !== 'pass' ? error.message : 'browser';
    } finally {
        clearTimeout(timer);
    }
    results.push({ id: item.id, status });
    if (status === 'timeout') break;
}
await fetch('/done', { method: 'POST', body: JSON.stringify(results) });
