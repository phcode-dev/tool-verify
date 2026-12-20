import { firstPick } from './entry.js';
import { cases } from './plan.js';
import { calculate } from './controls.js';
import { journeys } from './journeys.js';
import { openPage, locale } from './locales.js';

const frame = document.querySelector('iframe');
let samples;
async function check(item) {
    if (item.id === 'pending-picker') return firstPick(document.querySelector('iframe'));
    if (item.scale) {
        samples ??= await openPage(frame);
        return calculate(samples, item.scale);
    }
    const ui = await openPage(frame);
    if (item.code) return locale(ui, item.code);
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
    if (results.length === 1 || results.length % 8 === 0 || results.length === cases.length) {
        await fetch('/progress/' + results.length);
    }
}
await fetch('/done', { method: 'POST', body: JSON.stringify(results) });
