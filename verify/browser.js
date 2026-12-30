import { timing } from './entry.js';
import { cases } from './plan.js';
import { run } from './journeys.js';
const frame=document.querySelector('iframe');
const results = [];
for (const item of cases) {
    let timer, status = 'pass';
    try {
        await Promise.race([run(frame,item), new Promise((_, reject) => {
            timer = setTimeout(() => reject(Error('timeout')), 30000);
        })]);
    } catch (error) {
        status = error?.message && error.message !== 'pass' ? error.message : 'browser';
    } finally {
        clearTimeout(timer);
    }
    results.push({ id: item.id, status, ...(item.id === 'startup' && { timing }) });
    // A failed case can leave a resource held. Report that failure before later checks wait on it.
    if (status !== 'pass') break;
    if (results.length === 1 || results.length % 8 === 0 || results.length === cases.length) {
        await fetch('/progress/' + results.length);
    }
}
await fetch('/done', { method: 'POST', body: JSON.stringify(results) });
