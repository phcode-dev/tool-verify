import { cases, pages } from './plan.js';
import { entry } from './entry.js';
import { sweep } from './controls.js';
import { journeys } from './journeys.js';
import { openPage, locale } from './locales.js';

const frame = document.querySelector('iframe');
async function check(item) {
    if (item.start) return entry(frame, item);
    const ui = await openPage(frame, item.page || pages[0]);
    if (item.values) return sweep(ui, item.values);
    if (item.page) return locale(ui, item.page, item.more);
    return journeys[item.check](ui);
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
    if (results.length % 8 === 0 || status !== 'pass' || results.length === cases.length) {
        void fetch('/progress/' + results.length).catch(() => {});
    }
    if (status === 'timeout') break;
}
await fetch('/done', { method: 'POST', body: JSON.stringify(results) });
