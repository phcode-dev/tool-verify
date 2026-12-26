import { cases, pages } from './plan.js';
import { entry } from './entry.js';
import { sweep } from './controls.js';
import { journeys } from './journeys.js';
import { openPage } from './locales.js';

const frame = document.querySelector('iframe');
let sample;
async function check(item, checkpoint, signal, timing) {
    if (item.slot !== undefined) return entry(frame, item, signal, timing);
    if (item.action === 'sample') {
        sample ??= await openPage(frame, pages[0]);
        sample.empty();
        await sweep(sample, item);
        sample.clear.click();
        sample.empty();
        return;
    }
    sample = undefined;
    const ui = await openPage(frame, pages[0]);
    return journeys[item.action](ui, checkpoint);
}

// Visit only the first part of the published form. No module has started yet.
// The last edit may intentionally leave an empty draft.
async function immediateInput(page, filename) {
    const response = await fetch(page.path);
    if (!response.ok) throw Error('initial');
    const raw = (await response.text()).split(/<main\b/i).at(1);
    const file = /<input\b[^>]*\btype="file"[^>]*>/i.exec(raw);
    const draft = /<textarea\b(?![^>]*\breadonly\b)[^>]*>[\s\S]*?<\/textarea>/i.exec(raw);
    if (!draft || !file) throw Error('controls');
    const last = token => token.index + token[0].length;
    const fragment = raw.slice(Math.min(draft.index, file.index), Math.max(last(draft), last(file)));
    if (/<(?:img|iframe|object|embed|link)\b|<script[^>]*\bsrc=/i.test(fragment)) throw Error('initial');
    const target = document.createElement('iframe');
    target.hidden = true;
    document.body.append(target);
    try {
        const d = target.contentDocument, w = target.contentWindow;
        d.open();
        d.write('<!doctype html><body>' + fragment);
        const box = d.querySelector('textarea:not([readonly])');
        const open = d.querySelector('input[type=file]');
        const pick = name => {
            const selection = new w.DataTransfer();
            selection.items.add(new w.File(['Orange'], name));
            open.files = selection.files;
            open.dispatchEvent(new w.Event('change', { bubbles: true }));
            if (open.files[0]?.name !== name) throw Error('selection');
        };
        box.value = 'Apple';
        for (const value of ['Pear', '']) {
            pick(filename);
            box.value = value;
            box.dispatchEvent(new w.Event('input', { bubbles: true }));
            if (open.files.length || box.value !== value) throw Error('selection');
        }
        pick(filename);
        d.close();
    } finally {
        target.remove();
    }
}

async function runVisit(item, checkpoint, signal, timing) {
    if (item.action === 'typing') {
        for (const route of pages) await immediateInput(route, 'draft.txt');
    }
    return check(item, checkpoint, signal, timing);
}

const results = [];
for (const item of cases) {
    // Each completed language must pass the whole layout sweep. A stalled
    // group still fails at 30 seconds, and only the full visit earns a pass.
    let timer, checkpoint, status = 'pass';
    const visit = new AbortController();
    const timing = item.slot === undefined ? undefined : {};
    const timeout = new Promise((_, reject) => {
        checkpoint = () => {
            clearTimeout(timer);
            timer = setTimeout(() => reject(Error('timeout')), 30000);
        };
        checkpoint();
    });
    try {
        await Promise.race([runVisit(item, () => checkpoint?.(), visit.signal, timing), timeout]);
    } catch (error) {
        status = error?.message && error.message !== 'pass' ? error.message : 'browser';
    } finally {
        checkpoint = undefined;
        clearTimeout(timer);
        visit.abort();
    }
    results.push({ id: item.id, status, timing });
    if (results.length % 8 === 0 || status !== 'pass' || results.length === cases.length) {
        void fetch('/progress/' + results.length).catch(() => {});
    }
    if (status === 'timeout') break;
}
await fetch('/done', { method: 'POST', body: JSON.stringify(results) });
