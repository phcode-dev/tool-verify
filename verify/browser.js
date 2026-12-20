import { cases } from './plan.js';
import { open } from './controls.js';
import { first } from './entry.js';
import { idle } from './locales.js';
import { tryExample, retain, action } from './journeys.js';

const frame = document.querySelector('iframe');
let ui;
async function check(item) {
    if (item.delay != null) return first(frame,item);
    if (item.code || item.sample != null) {
        ui ??= await open(frame);
        if (item.code) {
            await ui.change('en');
            return retain(ui,item.code);
        }
        return tryExample(ui,item);
    }
    ui = null;
    if (item.id === 'direct-language') return idle(frame);
    const fresh = await open(frame);
    if (item.id === 'retain-input') return retain(fresh,'es');
    return action(fresh,item.id);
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
