import { cases, pages } from './plan.js';
import { entry } from './entry.js';
import { sweep } from './controls.js';
import { journeys } from './journeys.js';
import { openPage, locale } from './locales.js';

const frame = document.querySelector('iframe');
let samples;
async function check(item) {
    if (item.copy) return checkDelayedCopy(frame, item);
    if (item.visits) return entry(frame, pages[0], item.visits);
    if (item.values) {
        samples ??= await openPage(frame, pages[0]);
        return sweep(samples, item);
    }
    const page = pages.find(entry => entry.lang === item.code);
    const ui = await openPage(frame, page || pages[0]);
    if (item.code) return locale(ui, item.code, Boolean(page));
    return journeys[item.id](ui);
}

const results = [];
// Safari may open a fresh session between independent visits. Keep the
// original order and report each case once, including the final range.
const range = document.querySelector('meta[name=range]')?.content ?? ('0,' + cases.length);
const [begin, end] = range.split(',').map(Number);
for (const item of cases.slice(begin, end)) {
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
}
await fetch('/done', { method: 'POST', body: JSON.stringify(results) });

import { waitForHold } from './navigation.js';

async function checkDelayedCopy(frame, item) {
    const { path, slot, button, expected, result, status, message, input, value } = item.copy;
    const verify = (condition, code) => { if (!condition) throw Error(code); };
    async function wait(t) {
        const end = Date.now() + 8200;
        while (!t()) {
            verify(Date.now() < end, 'initial');
            await new Promise(done => setTimeout(done, 25));
        }
    }
    localStorage.removeItem('phcode-language');
    const old = frame.contentDocument;
    frame.width = 420;
    frame.height = 800;
    frame.src = path;
    await waitForHold(slot, 12300);
    let updated = false, doc, matches;
    try {
        await wait(() => frame.contentDocument !== old && frame.contentDocument?.location.pathname === path &&
            frame.contentDocument?.getElementById(button)?.disabled === false);
        doc = frame.contentDocument;
        const win = doc.defaultView, get = id => doc.getElementById(id);
        win.addEventListener('languagechange', () => { updated = true; }, { once:true });
        let tries = 0;
        Object.defineProperty(win.navigator, 'clipboard', { configurable:true, value: {
            async writeText(text) {
                if (text === expected) tries++;
                throw Error('denied');
            }
        }});
        const command = doc.execCommand?.bind(doc);
        doc.execCommand = verb => verb === 'copy' ? false : command?.(verb);
        get(input).value = value;
        get(input).dispatchEvent(new win.Event('input', {bubbles:true}));
        await wait(() => get(result).textContent === expected);
        get(button).click();
        matches = () => tries === 1 && get(input).value === value && get(result).textContent === expected &&
            String(win.getSelection()) === expected && get(status).textContent.trim() &&
            get(status).textContent.trim() === get(message).textContent.trim();
        await wait(matches);
        verify(!updated, 'initial');
    } finally {
        verify((await fetch('/resume/' + slot)).status === 204, 'navigation');
    }
    await wait(() => updated);
    await new Promise(done => setTimeout(done, 60));
    verify(frame.contentDocument === doc && matches(), 'selection');
}
