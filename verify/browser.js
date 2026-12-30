import { cases } from './plan.js';
import { run } from './journeys.js';
let frame=document.querySelector('iframe');
const results = [];
for (const item of cases) {
    let timer, status = 'pass';
    try {
        if (['optional-no','optional-wait','plain','early','chosen','controls','guide','demo',
            'manual','local','discard','fail','timeout','newest','input-2-rule-download','file-2-rule-download'].includes(item.id)) {
            const next=document.createElement('iframe');
            frame.replaceWith(next);
            frame=next;
        }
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
    if (results.length === 1 || results.length % 8 === 0 || results.length === cases.length) {
        await fetch('/progress/' + results.length);
    }
}
await fetch('/done', { method: 'POST', body: JSON.stringify(results) });
