import { cases, pages } from './plan.js';
import { start } from './entry.js';
import { sample } from './controls.js';
import { journeys } from './journeys.js';
import { interfaces, openPage, translatedPage } from './locales.js';

const frame = document.querySelector('iframe');
let workbench;

async function check(test) {
    if (test.slot !== undefined) return start(frame, pages[0], test);
    if (test.values) {
        workbench ??= await openPage(frame, pages[0]);
        return sample(workbench, test.values);
    }
    if (test.lang) {
        const page = pages.find(item => item.lang === test.lang);
        await translatedPage(await openPage(frame, page), page);
    }
    const ui = await openPage(frame, pages[0]);
    if (test.codes) return interfaces(ui, test.codes);
    return journeys[test.check](ui);
}

const results = [];
for (const test of cases) {
    let timer, status = 'pass';
    try {
        await Promise.race([check(test), new Promise((_, reject) => {
            timer = setTimeout(() => reject(Error('timeout')), 30000);
        })]);
    } catch (error) {
        status = error?.message && error.message !== 'pass' ? error.message : 'browser';
    } finally {
        clearTimeout(timer);
    }
    results.push({ id: test.id, status });
    if (status === 'timeout') break;
}
await fetch('/done', { method: 'POST', body: JSON.stringify(results) });
