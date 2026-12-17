import { firstPick } from './entry.js';
import { cases } from './plan.js';
import { openPage, convert } from './controls.js';
import { journeys } from './journeys.js';
import { published, switchLanguage } from './locales.js';

async function check(item) {
    if (item.id === 'pending-picker') return firstPick(document.querySelector('iframe'));
    if (item.id === 'translated-pages') return published();
    const ui = await openPage();
    if (item.via) return convert(ui, item);
    if (item.id === 'change-language') return switchLanguage(ui);
    return journeys[item.id](ui);
}

const results = [];
for (const item of cases) {
    let timer, status = 'pass';
    try {
        await Promise.race([check(item), new Promise((_, reject) => {
            timer = setTimeout(() => reject(Error('timeout')), item.id === 'cancel' ? 90000 : 30000);
        })]);
    } catch (error) {
        status = error?.name === 'CheckFailed' || error?.message === 'timeout' ? error.message : 'browser';
    } finally {
        clearTimeout(timer);
    }
    results.push({ id: item.id, status });
    if (status === 'timeout') break;
}
await fetch('/done', { method: 'POST', body: JSON.stringify(results) });
