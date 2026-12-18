import { cases, pages } from './plan.js';
import { entry } from './entry.js';
import { sweep } from './controls.js';
import { journeys } from './journeys.js';
import { openPage } from './locales.js';

const frame = document.querySelector('iframe');
let workspace;
async function check(item) {
    if (item.start) return entry(frame, item);
    if (item.values) {
        // Clear through the page and check the reset before each new list.
        // Repeated imports must work in the same document.
        if (!workspace) workspace = await openPage(frame, pages[0]);
        else {
            workspace.clear.click();
            if (workspace.option.value !== 'asc') workspace.toggle();
            workspace.empty();
        }
        return sweep(workspace, item.values);
    }
    workspace = undefined;
    const ui = await openPage(frame, pages[0]);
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
