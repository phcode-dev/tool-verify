import { cases, checking } from './plan.js';
import { until, requireThat } from './controls.js';
import { opening, visit, state, rendered } from './entry.js';
import { inspect } from './locales.js';
import { task } from './journeys.js';
const frame = document.querySelector('iframe');
let ui;
async function check(item) {
    if (item.order) {
        ui = await opening(frame, item);
        return;
    }
    if (item.locale) {
        if (!ui) {
            ui = await visit(frame);
            ui.load(checking ? '<b id="x">Vine</b><i id="x">Rose</i>' : '<p>Flora</p>');
            if (checking) await state(ui, 'Findings');
            else await rendered(ui,'Flora');
        }
        return inspect(ui, item.locale);
    }
    if (item.id === 'retry-check' || item.id === 'text-only') {
        requireThat(ui,'initial');
        return task(ui,item);
    }
    ui = null;
    if (item.id === 'early-notice') return task({frame},item);
    const current = await visit(frame,item.target);
    if (checking) await until(() => current.doc.querySelector('.cm-content'),'initial');
    return task(current,item);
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
