import { cases, pages } from './plan.js';
import { entry } from './entry.js';
import { sweep } from './controls.js';
import { journeys } from './journeys.js';
import { openPage, locale } from './locales.js';

const frame = document.querySelector('iframe');
let samples;
async function check(item) {
    if (item.visits) return entry(frame, pages[0], item.visits);
    if (item.values) {
        samples ??= await openPage(frame, pages[0]);
        return sweep(samples, item);
    }
    const page = pages.find(entry => entry.lang === item.code);
    const ui = await openPage(frame, page || pages[0]);
    if (item.code) return locale(ui, item.code, Boolean(page));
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
