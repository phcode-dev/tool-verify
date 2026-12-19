import { cases } from './plan.js';
import { welcome, basic, order, boot } from './entry.js';
import { convert } from './controls.js';
import { journeys } from './journeys.js';
import { openPage, locale, help } from './locales.js';

const frame = document.querySelector('iframe');
const start = { 'welcome-file':welcome, 'plain-input':basic, 'edit-order':order, 'early-actions':boot, 'help-and-files':help };
let sample;
async function check(item) {
    if (start[item.id]) return start[item.id](frame);
    if (item.entry) {
        sample ??= await openPage(frame);
        return convert(sample, item);
    }
    const ui = await openPage(frame);
    if (item.code) return locale(ui, item.code);
    return journeys[item.id](ui);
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
    if (results.length % 12 === 0) await fetch('/progress/' + results.length);
}
await fetch('/done', { method: 'POST', body: JSON.stringify(results) });
