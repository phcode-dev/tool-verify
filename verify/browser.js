import { cases, pages } from './plan.js';
import { start } from './entry.js';
import { sample } from './controls.js';
import { journeys } from './journeys.js';
import { interfaces, openPage, translatedPage } from './locales.js';

const frame = document.querySelector('iframe');
let workbench;

// A localized page and a menu-selected interface are independent visits.
// Give each exercise its own deadline. Every visit is mandatory and the
// runner still enforces its overall deadline for the complete result.
async function timed(action) {
    let timer;
    try {
        return await Promise.race([action(), new Promise((_, reject) => {
            timer = setTimeout(() => reject(Error('timeout')), 30000);
        })]);
    } finally {
        clearTimeout(timer);
    }
}

async function check(test) {
    if (test.slot !== undefined) return timed(() => start(frame, pages[0], test));
    if (test.values) {
        return timed(async () => {
            workbench ??= await openPage(frame, pages[0]);
            await sample(workbench, test.values);
        });
    }
    if (!test.codes) return timed(async () => journeys[test.check](await openPage(frame, pages[0])));
    if (test.lang) {
        const page = pages.find(item => item.lang === test.lang);
        const visit = await timed(() => openPage(frame, page));
        await timed(() => translatedPage(visit, page));
    }
    const ui = await timed(() => openPage(frame, pages[0]));
    for (const code of test.codes) await timed(() => interfaces(ui, [code]));
}

const results = [];
for (const test of cases) {
    let status = 'pass';
    try {
        await check(test);
    } catch (error) {
        status = error?.message && error.message !== 'pass' ? error.message : 'browser';
    }
    results.push({ id: test.id, status });
    // Progress is diagnostic only. Only the complete /done payload can pass.
    if (!test.values || results.length % 24 === 0 || results.length === cases.length) {
        void fetch('/progress/' + results.length).catch(() => {});
    }
    if (status === 'timeout') break;
}
await fetch('/done', { method: 'POST', body: JSON.stringify(results) });
