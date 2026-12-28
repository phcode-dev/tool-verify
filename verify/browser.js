import { cases as plan } from './plan.js';
import { progressDue } from './navigation.js';
import { visit } from './entry.js';
import { inspect } from './locales.js';
import { checkTask, checkFile } from './journeys.js';
const { start, end } = document.documentElement.dataset;
const cases = start === undefined ? plan : plan.slice(Number(start), Number(end));
let frame = document.querySelector('iframe');
async function check(item) {
    if (results.length) {
        // Reset the browsing context between independent visits. Reloads and
        // language changes inside a case must keep using that case's frame.
        const fresh = document.createElement('iframe');
        frame.replaceWith(fresh);
        frame = fresh;
    }
    const ui = await visit(frame, item);
    if (item.source) return checkFile(ui, item);
    if (item.language) return inspect(ui, item.language);
    await checkTask(ui, item.id);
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
    if (progressDue(results.length, cases.length)) {
        await fetch('/progress/' + results.length);
    }
}
await fetch('/done', { method: 'POST', body: JSON.stringify(results) });
