import { cases, pages } from './plan.js';
import { until, requireThat } from './controls.js';
import { openEarly, visit, state } from './entry.js';
import { inspect } from './locales.js';
import { task } from './journeys.js';

const frame = document.querySelector('iframe');
let current;
async function check(item) {
    if (item.order) {
        current = await openEarly(frame, item);
        return;
    }
    if (item.id === 'parser-retry') {
        current.click('hcRetry');
        await state(current,'Changed');
        requireThat(current.get('hcResult').value === '<section>Aster</section>');
        return;
    }
    if (item.id === 'no-highlighter') {
        current.type('<p style="padding:0">Fig</p>');
        await state(current,'Changed');
        current.click('hcShowResult');
        requireThat(!current.get('hcResult').hidden && current.get('hcResult').readOnly);
        return current.download('hcDownload','Aster_cleaned.html','<p>Fig</p>');
    }
    if (item.locale) {
        if (!current) {
            current = await visit(frame);
            current.load('<dl><dt>Sun</dt><dd>High</dd></dl>', 'orchard.htm');
            await state(current, 'Unchanged');
            await until(() => current.doc.querySelector('#hcSourceEditor .cm-content'));
        }
        return inspect(current,item.locale);
    }
    current = null;
    if (item.id === 'tour') {
        for (const target of pages) {
            const translated = await visit(frame,target);
            await until(() => translated.doc.querySelector('#hcSourceEditor .cm-content'));
            await task(translated,item);
        }
        return;
    }
    const app = await visit(frame);
    await until(() => app.doc.querySelector('#hcSourceEditor .cm-content'));
    return task(app, item);
}

// Visit only the first part of the published form. No module has started yet.
// The last edit may intentionally leave an empty draft.
async function immediateInput(page, filename) {
    const response = await fetch(page.path);
    if (!response.ok) throw Error('initial');
    const source = await response.text();
    const rawTitle = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(source)?.[1];
    if (!rawTitle) throw Error('labels');
    const title = new DOMParser().parseFromString('<title>'+rawTitle+'</title>', 'text/html').title;
    if (Array.from(title).length > 70 || !title.includes('HTML') || !title.endsWith('| Phoenix Code')) throw Error('labels');
    const raw = source.split(/<main\b/i).at(1);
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

async function runVisit(item) {
    if (item.id === 'load-then-write') {
        for (const route of pages) await immediateInput(route, 'draft.htm');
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
    if (status === 'timeout') break;
    if (results.length === 1 || results.length % 8 === 0 || results.length === cases.length) {
        await fetch('/progress/' + results.length);
    }
}
await fetch('/done', { method: 'POST', body: JSON.stringify(results) });
