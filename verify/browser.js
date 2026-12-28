import { cases, pages } from './plan.js';
import { welcome, basic, order, boot } from './entry.js';
import { convert } from './controls.js';
import { journeys } from './journeys.js';
import { openPage, locale, help } from './locales.js';

const frame = document.querySelector('iframe');
const start = { 'welcome-file':welcome, 'plain-input':basic, 'edit-order':order, 'early-actions':boot, 'help-and-files':help };
let sample, session;
async function check(item) {
    if (start[item.id]) {
        session = undefined;
        return start[item.id](frame);
    }
    if (item.entry) {
        sample ??= await openPage(frame);
        return convert(sample, item);
    }
    sample = undefined;
    // Keep cases that instrument browser APIs, count events or navigate
    // isolated. Use Clear between ordinary edits and language changes.
    if (['save-exact','worker-unavailable','load-denied','copy-declined',
        'data-boundary','clean-navigation'].includes(item.id)) {
        session = undefined;
        return journeys[item.id](await openPage(frame));
    }
    if (!session) session = await openPage(frame);
    else {
        if (session.d.documentElement.lang !== 'en') await session.language('en');
        session.hit('clearBtn');
        session.hit('jsonCodeTab');
        session.set('jsonIndent', '2');
        frame.width = 390;
        frame.height = 850;
        if (['jsonInput','jsonOutput','jsonSearch','jsonPointer'].some(id => session.value(id)) ||
            !session.get('jsonDownloadBtn').disabled || !session.get('jsonTreePanel').hidden) throw Error('reset');
    }
    if (item.code) return locale(session, item.code);
    return journeys[item.id](session);
}

// Visit only the first part of the published form. No module has started yet.
// The last edit may intentionally leave an empty draft.
async function immediateInput(page, filename, independent) {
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
        if (independent) {
            pick('letter.docx');
            box.value = 'Apricot';
            box.dispatchEvent(new w.Event('input', { bubbles: true }));
            if (open.files[0]?.name !== 'letter.docx') throw Error('selection');
        }
        pick(filename);
        d.close();
    } finally {
        target.remove();
    }
}

async function runVisit(item) {
    if (item.id === 'edit-order') {
        for (const route of pages) await immediateInput(route, 'draft.json', false);
    }
    return check(item);
}

const results = [];
for (const item of cases) {
    let timer, status = 'pass';
    try {
        await Promise.race([runVisit(item), new Promise((_, reject) => {
            timer = setTimeout(() => reject(Error('timeout')), 30000);
        })]);
    } catch (error) {
        status = error?.message && error.message !== 'pass' ? error.message : 'browser';
    } finally {
        clearTimeout(timer);
    }
    results.push({ id: item.id, status });
    // A failed case can leave a resource held. Report that failure before later checks wait on it.
    if (status !== 'pass') break;
    if (results.length % 12 === 0) await fetch('/progress/' + results.length);
}
await fetch('/done', { method: 'POST', body: JSON.stringify(results) });
