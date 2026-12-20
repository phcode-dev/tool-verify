import { cases } from './plan.js';
import { visit, opening } from './entry.js';
import { idle, switchActive } from './locales.js';
import { exercise } from './journeys.js';
const frame = document.querySelector('iframe');
let ui;
async function check(item) {
    if (item.delay != null) return opening(frame,item);
    if (item.id === 'visit-link') {
        ui = null;
        return idle(frame);
    }
    if (item.code) {
        ui ??= await visit(frame);
        if (ui.doc.documentElement.lang !== 'en') await ui.language('en');
        ui.reset();
        return switchActive(ui,item.code);
    }
    if (item.pair) {
        ui ??= await visit(frame);
        ui.reset();
        return ui.run(item.pair,!!item.back);
    }
    ui = null;
    if (item.id === 'change-after-input') return switchActive(await visit(frame),'es');
    return exercise(await visit(frame),item.id);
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
