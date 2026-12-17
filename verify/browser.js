import { firstPick } from './entry.js';
import { cases } from './plan.js';
import { documentCheck } from './entry.js';

const frame = document.querySelector('iframe');
async function check(item) {
    if (item.id === 'pending-picker') return firstPick(document.querySelector('iframe'));
    return documentCheck(frame, item);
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
