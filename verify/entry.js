import { waitForHold } from './navigation.js';
import { pages } from './plan.js';

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
function requireResult(ok, code) {
    if (!ok) throw Error(code);
}
async function until(test, code) {
    const start = Date.now();
    while (!test()) {
        requireResult(Date.now() - start < 35000, code);
        await wait(25);
    }
}

// This uses the browser's native label activation, then supplies an in-memory
// file. No OS dialog or real files on the device are used by this driver.
function choose(doc, file) {
    const win = doc.defaultView;
    const input = doc.querySelector('main input[type=file]');
    const label = input.labels[0];
    const box = label.getBoundingClientRect();
    requireResult(input && input.accept && !input.disabled && box.width >= 44 && box.height >= 44, 'controls');
    let clicks = 0;
    const intercept = event => { clicks++; event.preventDefault(); };
    input.addEventListener('click', intercept);
    label.click();
    input.removeEventListener('click', intercept);
    requireResult(clicks === 1, 'events');
    const transfer = new win.DataTransfer();
    // Keep the File and its ArrayBuffer in the same browser realm as the tool.
    transfer.items.add(new win.File([file], file.name, { type: file.type }));
    input.files = transfer.files;
    input.dispatchEvent(new win.Event('change', { bubbles: true }));
    return input;
}
// Read the main XML part of a small generated OOXML download in the browser.
async function documentDetails(buffer) {
    const view = new DataView(buffer);
    const u16 = p => view.getUint16(p, true);
    const u32 = p => view.getUint32(p, true);
    const end = buffer.byteLength - 22;
    requireResult(end >= 0 && u32(0) === 0x04034b50 && u32(end) === 0x06054b50, 'preview');
    let start = u32(end + 16), media = 0, details;
    while (start < end) {
        requireResult(u32(start) === 0x02014b50, 'preview');
        const length = u16(start + 28);
        const name = new TextDecoder().decode(buffer.slice(start + 46, start + 46 + length));
        if (name.startsWith('word/media/')) media++;
        if (name === 'word/document.xml') {
            const local = u32(start + 42);
            const content = local + 30 + u16(local + 26) + u16(local + 28);
            const compressed = new Blob([buffer.slice(content, content + u32(start + 20))]);
            const xml = u16(start + 10) === 0 ? await compressed.text() :
                await new Response(compressed.stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
            const doc = new DOMParser().parseFromString(xml, 'application/xml');
            const text = root => Array.from(root.getElementsByTagNameNS('*', 't'), el => el.textContent).join('');
            const underline = Array.from(doc.getElementsByTagNameNS('*', 'r'))
                .filter(el => el.getElementsByTagNameNS('*', 'u').length).map(text).join('');
            details = { text:text(doc), underline, drawings:doc.getElementsByTagNameNS('*', 'drawing').length };
        }
        start += 46 + length + u16(start + 30) + u16(start + 32);
    }
    requireResult(details, 'preview');
    return { ...details, media };
}

function type(doc, value) {
    const draft = doc.getElementById('mdInput');
    draft.value = value;
    draft.dispatchEvent(new doc.defaultView.Event('input', { bubbles:true }));
}

function textFile(text, ext = 'md') {
    return new File([text], 'jetty.' + ext, { type:'text/plain' });
}

async function sample() {
    const response = await fetch('/sample.docx');
    requireResult(response.ok, 'initial');
    return new File([await response.blob()], 'bay.docx', {
        type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    });
}

async function visit(frame, page, beforeLoad) {
    localStorage.removeItem('phcode-language');
    const loaded = new Promise(resolve => frame.addEventListener('load', resolve, { once:true }));
    const previous = frame.contentDocument;
    frame.width = 390;
    frame.height = 850;
    frame.src = page.path;
    if (beforeLoad) {
        await until(() => {
            const doc = frame.contentDocument;
            return doc !== previous && doc?.readyState === 'interactive' && doc.getElementById('documentFile');
        }, 'startup-timeout');
        const pending = frame.contentDocument;
        await until(() => Array.from(pending.querySelectorAll('link[rel=stylesheet]')).every(link => link.sheet), 'layout');
        await waitForHold(beforeLoad.slot, 35000);
        try { await beforeLoad.action(pending); }
        finally { requireResult((await fetch('/resume/' + beforeLoad.slot)).ok, 'initial'); }
    }
    await loaded;
    const doc = frame.contentDocument;
    requireResult(doc.location.pathname === page.path, 'navigation');
    await until(() => doc.documentElement.lang.toLowerCase() === page.lang, 'language');
    return doc;
}

// Capture the file at the same activation that would present the system
// download sheet. The converter and worker create all file bytes.
async function save(doc, id, name) {
    const win = doc.defaultView;
    const button = doc.getElementById(id);
    await until(() => !button.disabled, 'controls');
    const link = win.HTMLAnchorElement.prototype;
    const normal = link.click;
    const create = win.URL.createObjectURL;
    const downloads = new Map();
    let output;
    try {
        win.URL.createObjectURL = function (data) {
            const url = create.call(this, data);
            downloads.set(url, data);
            return url;
        };
        link.click = function () {
            if (!this.download) return normal.call(this);
            requireResult(!output, 'events');
            output = { name:this.download, data:downloads.get(this.href) };
        };
        button.click();
        await until(() => output || !doc.getElementById('errorDisplay').hidden &&
            doc.getElementById('errorDisplay').offsetHeight > 0, 'events');
        // Separate a visible export error from the browser capture and the
        // suggested name. Only fixed categories leave this page.
        const fresh = name === 'document.docx';
        requireResult(output, fresh ? 'recovery' : 'initial');
        requireResult(output.data, fresh ? 'events' : 'selection');
        requireResult(output.name === name, fresh ? 'reset' : 'labels');
        return await output.data.arrayBuffer();
    } finally {
        link.click = normal;
        win.URL.createObjectURL = create;
    }
}

const exportFile = (doc, name = 'document.docx') => save(doc, 'convertDocxBtn', name);
const input = doc => doc.getElementById('mdInput').value;
const result = doc => doc.getElementById('mdOutput').textContent;
async function readback(doc) {
    const bytes = await save(doc, 'downloadMdBtn', 'bay.md');
    const text = new TextDecoder('utf-8', { fatal:true }).decode(bytes);
    requireResult(text === result(doc), 'preview');
    return text;
}

async function badFiles(doc, combined) {
    type(doc, 'Keep this draft');
    if (combined) {
        choose(doc, await sample());
        await until(() => result(doc).trim() === 'North pier', 'sync');
    }
    for (const bytes of [[194], [0,66], [], [32,10]]) {
        choose(doc, textFile(new Uint8Array(bytes)));
        await until(() => doc.getElementById('errorDisplay').offsetHeight > 0, 'recovery');
        requireResult(input(doc) === 'Keep this draft', 'recovery');
        if (combined) requireResult((await readback(doc)).trim() === 'North pier', 'sync');
    }
    choose(doc, textFile('\ufeffUpdated café'));
    await until(() => input(doc) === 'Updated café', 'recovery');
    requireResult(doc.getElementById('errorDisplay').offsetHeight === 0, 'recovery');
}

async function first(frame, page, markdown) {
    const file = markdown ? textFile('Initial entry') : await sample();
    const doc = await visit(frame, page, { slot:1, action(d) {
        const selected = choose(d, file);
        requireResult(selected.files.length === 1, 'selection');
    } });
    await until(() => !doc.getElementById('documentFile').files.length &&
        (markdown ? input(doc) === 'Initial entry' : result(doc).trim() === 'North pier'), 'sync');
}

async function editOrder(frame, page, combined) {
    const first = await visit(frame, page, { slot:2, action(d) {
        requireResult(d.getElementById('convertDocxBtn').disabled, 'controls');
        choose(d, textFile('First entry'));
        type(d, 'Later edit');
    } });
    await until(() => !first.getElementById('convertDocxBtn').disabled, 'controls');
    requireResult(input(first) === 'Later edit', 'sync');
    if (!combined) requireResult((await documentDetails(await exportFile(first))).text === 'Later edit', 'preview');
    const second = await visit(frame, page, { slot:3, async action(d) {
        if (combined) choose(d, await sample());
        type(d, 'Separate note');
        if (!combined) choose(d, textFile('Selected last'));
    } });
    if (combined) {
        await until(() => result(second).trim() === 'North pier', 'sync');
        requireResult(input(second) === 'Separate note', 'sync');
    } else await until(() => input(second) === 'Selected last', 'sync');
}

async function importWord(doc, bytes) {
    choose(doc, new File([bytes], 'bay.docx', { type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }));
    await until(() => result(doc).length > 0, 'sync');
    return readback(doc);
}

async function clearName(doc, combined) {
    choose(doc, textFile('Old draft'));
    await until(() => input(doc) === 'Old draft', 'sync');
    if (!combined) {
        type(doc, 'Revision');
        const saved = await exportFile(doc, 'jetty.docx');
        requireResult((await documentDetails(saved)).text === 'Revision', 'preview');
    }
    type(doc, '');
    type(doc, combined ? 'C++11 and C++23\n\n![Map](harbour.jpg)' : 'New voyage');
    const bytes = await exportFile(doc);
    if (combined) {
        const content = await importWord(doc, bytes);
        requireResult(content.includes('C++11 and C++23') && content.includes('Map'), 'preview');
    } else requireResult((await documentDetails(bytes)).text === 'New voyage', 'preview');
}

async function pictures(doc) {
    const base = doc.location.origin;
    const text = [
        '![Local](../media-path.png)', '![Part](#start)',
        '[Station](' + base + '/media-link)', '![Signal](' + base + '/media-blue.png)',
        '![Notice](' + base + '/media-note.png)'
    ].join('\n\n');
    choose(doc, textFile(text));
    await until(() => input(doc) === text, 'sync');
    const info = await documentDetails(await exportFile(doc, 'jetty.docx'));
    requireResult(info.media === 1 && ['Local','Part','Station','Notice'].every(s => info.text.includes(s)) &&
        !info.text.includes('Signal'), 'preview');
    const counts = await (await fetch('/counts')).json();
    requireResult(counts.join(',') === '1,1,0,0', 'events');
    // A second export needs the window image decoder in a worker-based writer.
    const shape = btoa('<svg xmlns="http://www.w3.org/2000/svg" width="19" height="11"><circle r="5" fill="blue"/></svg>');
    type(doc, '![Orchard](data:image/svg+xml;base64,' + shape + ')');
    const illustration = await documentDetails(await exportFile(doc, 'jetty.docx'));
    requireResult(illustration.media === 1 && illustration.drawings === 1 && !illustration.text.includes('Orchard'), 'preview');
}

// Exercise the document controls before their translations are available.
// Only the page dictionary is paused. The conversion itself must finish.
async function openingMessage(frame, page, item) {
    const md = item.id === 'draft-error', success = item.id === 'translated-ready';
    const original = frame.contentDocument;
    if (original?.querySelector('#documentFile')) {
        await until(() => original.querySelector('button.language-option'), 'language');
    }
    localStorage.removeItem('phcode-language');
    const loaded = new Promise(resolve => frame.addEventListener('load', resolve, { once:true }));
    frame.width = 390;
    frame.height = 830;
    frame.src = page.path;
    const deadline = Date.now() + 12000;
    const waiting = async slot => {
        while (!(await fetch('/waiting/' + slot)).ok) {
            requireResult(Date.now() < deadline, 'startup-timeout');
            await wait(35);
        }
    };
    const resume = async slot => requireResult((await fetch('/resume/' + slot)).ok, 'initial');
    if (md) {
        await waiting(0);
        await resume(0);
    }
    await waiting(item.pause);
    let doc, message;
    try {
        await until(() => frame.contentDocument !== original &&
            frame.contentDocument?.getElementById('convertDocxBtn')?.disabled === false, 'controls');
        doc = frame.contentDocument;
        const key = success ? 'conversionAnnouncement' : 'errorDisplay';
        const data = success ? await sample() :
            new File([new Uint8Array([0xe1,0x8a])], md ? 'unfinished.md' : 'unfinished.docx');
        choose(doc, data);
        message = () => doc.getElementById(key).textContent.trim();
        await until(() => message().length, 'initial');
        requireResult(success ? message() === 'Markdown ready.' : message().startsWith('Couldn’t read'), 'initial');
        if (md) type(doc, 'Restored note');
    } finally {
        await resume(item.pause);
    }
    await loaded;
    await until(() => doc.querySelector('button.language-option'), 'language');
    if (md) {
        requireResult(!doc.getElementById('errorDisplay').offsetHeight && input(doc) === 'Restored note', 'recovery');
    } else {
        const ready = 'Markdown listo.';
        const expected = success ? ready : 'No se ha podido leer este documento de Word. Elige un archivo .docx válido e inténtalo de nuevo.';
        await until(() => message() === expected, 'translation');
        if (!success) choose(doc, await sample());
        await until(() => result(doc).trim() === 'North pier' &&
            doc.getElementById('conversionAnnouncement').textContent.trim() === ready, 'recovery');
        requireResult(!doc.getElementById('errorDisplay').offsetHeight, 'recovery');
    }
    const requests = doc.defaultView.performance.getEntriesByType('resource');
    requireResult(requests.some(r => new URL(r.name).pathname.endsWith('/' + page.lang + '.json')), 'initial');
    requireResult(!requests.some(r => /^\/strings\/translated\/(?!languages\.json)[a-z-]+\.json$/i.test(new URL(r.name).pathname)), 'events');
}

export async function check(frame, item) {
    const page = pages[item.page ?? 0];
    if (item.pause !== undefined) return openingMessage(frame, page, item);
    if (item.id === 'picker-at-load') return first(frame, page, pages.length === 1);
    if (item.id === 'typing-order') return editOrder(frame, page, pages.length !== 1);
    const doc = await visit(frame, page);
    if (item.id === 'move-between-languages') {
        choose(doc, textFile('# Wind', 'md'));
        await until(() => input(doc) === '# Wind', 'sync');
        type(doc, '# Wind and water');
        for (const lang of ['ar', 'es']) {
            const menu = () => Array.from(doc.querySelectorAll('.language-selector-btn'))
                .find(button => button.getClientRects().length);
            await until(() => menu() && doc.querySelector('button[data-lang="' + lang + '"]'), 'language');
            menu().click();
            const option = doc.querySelector('.language-selector.open button[data-lang="' + lang + '"]');
            requireResult(option && option.getClientRects().length, 'language');
            option.click();
            await until(() => doc.documentElement.lang === lang, 'language');
            requireResult(doc === frame.contentDocument && input(doc) === '# Wind and water', 'recovery');
        }
        const out = await exportFile(doc, 'jetty.docx');
        return requireResult((await documentDetails(out)).text.trim() === 'Wind and water', 'preview');
    }
    if (item.ext) {
        choose(doc, textFile('# Sun deck', item.ext));
        await until(() => input(doc) === '# Sun deck', 'sync');
        const bytes = await exportFile(doc, 'jetty.docx');
        return requireResult((await documentDetails(bytes)).text.trim() === 'Sun deck', 'preview');
    }
    if (item.id.startsWith('read-')) {
        choose(doc, await sample());
        await until(() => result(doc).trim() === 'North pier', 'sync');
        return requireResult((await readback(doc)).trim() === 'North pier', 'preview');
    }
    if (item.id === 'protect-work') return badFiles(doc, pages.length !== 1);
    if (item.id === 'replace-draft') return clearName(doc, pages.length !== 1);
    if (item.id === 'pictures') return pictures(doc);
    if (item.id === 'symbols') {
        type(doc, 'C++14 and C++23\n\nSee ++section two++ now.');
        const info = await documentDetails(await exportFile(doc));
        requireResult(info.text.includes('C++14 and C++23') && info.underline === 'section two', 'preview');
        type(doc, 'Use \\++plain++ with ++two++, then C++17.');
        const mixed = await documentDetails(await exportFile(doc));
        requireResult(mixed.text.includes('++plain++') && mixed.underline === 'two' && mixed.text.includes('C++17'), 'preview');
        return;
    }
    if (item.id === 'cells') {
        type(doc, '| Item | Deck |\n| --- | --- |\n| Port \\| Bow | **3** |');
        const table = await importWord(doc, await exportFile(doc));
        const rows = table.trim().split('\n');
        requireResult(rows.length === 3 && /^\| Item \| Deck \|$/.test(rows[0]) &&
            /^\| -+ \| -+ \|$/.test(rows[1]) && rows[2] === '| Port \\| Bow | **3** |', 'preview');
        return;
    }
    throw Error('controls');
}
