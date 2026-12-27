import { reviseAtLoad } from './entry.js';
import { firstPick, earlyEdit } from './entry.js';
import { cases, pages } from './plan.js';
import { openPage, checkLabels } from './locales.js';
import { checkStencil, journeys } from './journeys.js';

const frame = document.querySelector('iframe');
let lastStencil;
async function check(item) {
    if (item.id === 'revise-at-load') return reviseAtLoad(document.querySelector('iframe'));
    if (item.id === 'pending-picker') return firstPick(document.querySelector('iframe'));
    if (item.id === 'paste-at-start') return earlyEdit(frame, true);
    if (item.id === 'ready-actions') return earlyEdit(frame, false);
    // Exercise repeated imports in one tab. Each input starts with a verified empty workspace.
    const ui = item.path && lastStencil ? lastStencil : await openPage(frame, pages[0]);
    if (item.path) {
        ui.empty();
        await checkStencil(ui, item);
        await ui.update(() => ui.el('clearSvg').click());
        ui.empty();
        lastStencil = ui;
    } else {
        lastStencil = undefined;
        await journeys[item.id](ui);
    }
    ui.checkResources();

    if (item.id === 'sample-art') await checkLabels(ui, pages[0]);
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
    if (item.id === 'revise-at-load') {
        for (const route of pages) await immediateInput(route, 'draft.svg', false);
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
    if (results.length === 1 || !(results.length % 8) || results.length === cases.length) await fetch('/progress/' + results.length);
}
await fetch('/done', { method: 'POST', body: JSON.stringify(results) });
