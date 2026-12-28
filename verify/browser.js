import {cases} from './plan.js';
import {open, check} from './controls.js';
import {start} from './entry.js';
import {convert, adjust} from './journeys.js';
import {translate} from './locales.js';

const frame = document.querySelector('iframe');
let table;
async function exercise(item) {
    if (item.step !== undefined) return start(frame, item);
    if (item.input) {
        table ??= await open(frame);
        const box = table.el('reset').getBoundingClientRect();
        check(box.width >= 44 && box.height >= 44, 'bounds');
        return convert(table, item);
    }
    const ui = await open(frame);
    if (['fade-restore', 'compare-restore', 'replace-hue'].includes(item.id)) return adjust(ui, item.id);
    await translate(ui, item.id);
}

const results = [];
for (const item of cases) {
    let timer;
    let status = 'pass';
    try {
        await Promise.race([exercise(item), new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error('timeout')), 30000);
        })]);
    } catch (error) {
        status = /^[a-z-]{1,32}$/.test(error?.message) && error.message !== 'pass' ? error.message : 'browser';
    } finally {
        clearTimeout(timer);
    }
    results.push({id: item.id, status});
    if (status === 'timeout') break;
    if (results.length % 6 === 0) await fetch('/progress/' + results.length);
}
await fetch('/done', {method:'POST', body:JSON.stringify(results)});
