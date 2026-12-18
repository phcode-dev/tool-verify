import { cases, pages } from './plan.js';
import { entry } from './entry.js';
import { sweep } from './controls.js';
import { journeys } from './journeys.js';
import { openPage, locale } from './locales.js';

const frame = document.querySelector('iframe');
// Use the page's own Clear and Ignore case controls between data samples.
// Each sample starts with an asserted blank document and the default options.
// Startup, locales and individual interaction cases still get fresh documents.
let samplePage;
async function check(item) {
    if (item.start) return entry(frame, item);
    if (item.values) {
        samplePage ??= await openPage(frame, pages[0]);
        samplePage.empty();
        samplePage.masks();
        await sweep(samplePage, item.values);
        samplePage.clear.click();
        if (samplePage.option.checked) samplePage.toggle();
        samplePage.empty();
        return;
    }
    samplePage = undefined;
    const ui = await openPage(frame, item.page || pages[0]);
    if (item.page) return locale(ui, item.page, item.more);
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
