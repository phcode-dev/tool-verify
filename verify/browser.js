import { cases, pages } from './plan.js';
import { start } from './entry.js';
import { sample } from './controls.js';
import { journeys } from './journeys.js';
import { interfaces, openPage, translatedPage } from './locales.js';

const frame = document.querySelector('iframe');
let workbench, english;

// A localized page and a menu-selected interface are independent visits.
// Give each exercise its own deadline. Every visit is mandatory and the
// runner still enforces its overall deadline for the complete result.
async function timed(action, reason = 'timeout') {
    let timer;
    try {
        return await Promise.race([action(), new Promise((_, reject) => {
            timer = setTimeout(() => reject(Error(reason)), 30000);
        })]);
    } finally {
        clearTimeout(timer);
    }
}

const visitPage = page => timed(() => openPage(frame, page), 'load-timeout');

async function check(test) {
    if (test.slot !== undefined) return timed(() => start(frame, pages[0], test), 'startup-timeout');
    if (test.values) {
        workbench ??= await visitPage(pages[0]);
        return timed(() => sample(workbench, test.values));
    }
    if (test.check) {
        // Exercise independent edits on a working page. The real Reset action
        // must restore the example before each one. Navigation, scrolling and
        // the language groups still get their own fresh English visits.
        if (['example', 'limits', 'manual', 'spacing', 'stylesheet', 'pending'].includes(test.check)) {
            if (!english) english = await visitPage(pages[0]);
            else english.reset();
            return timed(() => journeys[test.check](english), 'action-timeout');
        }
        english = undefined;
        const ui = await visitPage(pages[0]);
        if (test.check === 'switching') return journeys.switching(ui, timed);
        return timed(() => journeys[test.check](ui), 'action-timeout');
    }
    if (test.lang) {
        const page = pages.find(item => item.lang === test.lang);
        const visit = await visitPage(page);
        await timed(() => translatedPage(visit, page));
    }
    const ui = await visitPage(pages[0]);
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
    if (status.endsWith('timeout')) break;
}
await fetch('/done', { method: 'POST', body: JSON.stringify(results) });
