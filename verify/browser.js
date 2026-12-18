import { firstPick } from './entry.js';
import { cases, pages } from './plan.js';
import { openPage, checkLabels } from './locales.js';
import { checkStencil, journeys } from './journeys.js';

const frame = document.querySelector('iframe');
// Import the matrix into the same tab, as a visitor replacing one drawing
// with another would do. Clear and verify every field before each next row.
let workspace;
async function check(item) {
    if (item.id === 'pending-picker') return firstPick(document.querySelector('iframe'));
    if (item.path) {
        workspace ??= await openPage(frame, pages[0]);
        workspace.empty();
        await checkStencil(workspace, item);
        workspace.checkResources();
        await workspace.update(() => workspace.el('clearSvg').click());
        workspace.empty();
        return;
    }
    workspace = undefined;
    const ui = await openPage(frame, pages[0]);
    await journeys[item.id](ui);
    ui.checkResources();

    if (item.id === 'sample-art') await checkLabels(ui, pages[0]);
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
    void fetch('/progress/' + results.length).catch(() => {});
    if (status === 'timeout') break;
}
await fetch('/done', { method: 'POST', body: JSON.stringify(results) });
