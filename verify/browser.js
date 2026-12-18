import { check } from './entry.js';
import { cases } from './plan.js';

const frame = document.querySelector('iframe');
const results = [];
for (const item of cases) {
    let timer, status = 'pass';
    try {
        await Promise.race([check(frame, item), new Promise((_, reject) => {
            timer = setTimeout(() => reject(Error('timeout')), 65000);
        })]);
    } catch (error) {
        status = error?.message && error.message !== 'pass' ? error.message : 'browser';
    } finally {
        clearTimeout(timer);
    }
    results.push({ id: item.id, status });
    void fetch('/progress/' + results.length).catch(() => {});
    if (status === 'timeout') break;
}
await fetch('/done', { method: 'POST', body: JSON.stringify(results) });
