import { cases } from './plan.js';
import { run } from './journeys.js';
const frame=document.querySelector('iframe');
const results = [];
// Each visit starts a clean editor. Keep one ordered result per case across Safari sessions.
const [begin, end] = (document.querySelector('meta[name=range]')?.content ?? ('0,' + cases.length)).split(',').map(Number);
for (const item of cases.slice(begin, end)) {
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
    results.push({ id: item.id, status });
    // A failed case can leave a resource held. Report that failure before later checks wait on it.
    if (status !== 'pass') break;
    if (results.length === 1 || results.length % 8 === 0 || begin + results.length === end) {
        await fetch('/progress/' + (begin + results.length));
    }
}
await fetch('/done', { method: 'POST', body: JSON.stringify(results) });
