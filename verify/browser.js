import { firstPick, earlyEdit } from './entry.js';
import { cases, pages } from './plan.js';
import { openPage, checkLabels } from './locales.js';
import { checkStencil, journeys } from './journeys.js';

const frame = document.querySelector('iframe');
let lastStencil;
async function check(item) {
    if (item.id === 'pending-picker') return firstPick(document.querySelector('iframe'));
    if (item.id === 'paste-at-start') return earlyEdit(frame, true);
    if (item.id === 'ready-actions') return earlyEdit(frame, false);
    // Exercise repeated imports in one tab. Each input starts with a verified empty workspace.
    const ui = item.path && lastStencil ? lastStencil : await openPage(frame, pages[0]);
    if (item.path) {
        ui.empty();
        await checkStencil(ui, item);
        await ui.update(() => ui.el('clearSvg').click());
        ui.empty();
        lastStencil = ui;
    } else {
        lastStencil = undefined;
        await journeys[item.id](ui);
    }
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
    if (status === 'timeout') break;
    if (results.length === 1 || !(results.length % 8) || results.length === cases.length) await fetch('/progress/' + results.length);
}
await fetch('/done', { method: 'POST', body: JSON.stringify(results) });
