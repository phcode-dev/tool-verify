import { pages, bundle } from './plan.js';

export const frame = document.querySelector('iframe');
export const read = (root, selector) => root.querySelector(selector);
export const source = doc => read(doc, '#htmlFormatterInput');
export const result = doc => read(doc, '#htmlFormatterOutput');
export const editor = doc => read(doc, '#htmlFormatterInputPane .cm-content');
export const rendered = doc => read(doc, '#htmlFormatterOutputPane .cm-content');
export const state = doc => read(doc, '#htmlFormatterStatus');
export const ready = doc => read(doc, 'button.language-option.active');

export function check(condition, reason = 'controls') {
    if (!condition) throw Error(reason);
}

export async function until(predicate, reason = 'timeout') {
    const deadline = Date.now() + 12000;
    while (!await predicate()) {
        check(Date.now() < deadline, reason);
        await new Promise(resolve => setTimeout(resolve, 40));
    }
}

export function press(root, selector) {
    const button = read(root, selector);
    check(button && button.offsetWidth && !button.disabled);
    button.click();
}

export async function open({ locale = 'en', width = 1180, delayed = false } = {}) {
    frame.width = width;
    frame.height = 880;
    const previous = frame.contentDocument;
    const { path } = pages.find(page => page.locale === locale);
    frame.src = path;
    await until(() => {
        const next = frame.contentDocument;
        return next && next !== previous && next.location.pathname === path && source(next);
    }, 'navigation');
    const doc = frame.contentDocument;
    if (!delayed) await until(() => ready(doc) && editor(doc) && rendered(doc), 'initial');
    return doc;
}

// The loopback server gates one resource at a time without altering its bytes.
export async function pending(slot, inspect) {
    await until(async () => (await fetch('/waiting/' + slot)).ok, 'initial');
    try {
        await inspect();
    } finally {
        check((await fetch('/resume/' + slot)).ok, 'sync');
    }
}

export async function labels(locale) {
    const response = await fetch(bundle(locale));
    check(response.ok, 'translation');
    return (await response.json()).strings;
}

export async function change(doc, locale) {
    const toggle = Array.from(doc.querySelectorAll('.language-selector-btn')).find(node => node.offsetWidth);
    check(toggle, 'language');
    toggle.click();
    press(doc, '.language-selector.open button[data-lang="' + locale + '"]');
    await until(() => frame.contentDocument === doc && doc.documentElement.lang === locale &&
        ready(doc)?.dataset.lang === locale, 'language');
    return labels(locale);
}

export function pageBundlesOnly(doc, locale) {
    const paths = doc.defaultView.performance.getEntriesByType('resource').map(row => new URL(row.name).pathname);
    check(paths.includes(bundle(locale)) &&
        !paths.some(path => /^\/strings\/translated\/(?!languages\.)[^/]+\.json$/.test(path)), 'translation');
}

// Every sample fits in the viewport. Compare the visible text line by line,
// including leading spaces, instead of relying on a hidden field alone.
export function lines(content) {
    return Array.from(content.querySelectorAll('.cm-line'), line => line.textContent).join('\n');
}

// Send a synthetic paste event to the actual editable surface. No system
// clipboard access, editor internals or external resources are required.
export async function paste(doc, text) {
    const target = editor(doc);
    const win = doc.defaultView;
    check(target.isContentEditable && target.offsetWidth, 'selection');
    const expected = source(doc).value + text;
    target.focus();
    const event = new win.Event('paste', { bubbles: true, cancelable: true });
    const data = new win.DataTransfer();
    data.setData('text/plain', text);
    Object.defineProperty(event, 'clipboardData', { value: data });
    check(!target.dispatchEvent(event), 'events');
    await until(() => lines(target) === expected, 'sync');
}

export async function assertResult(doc, input, expected, warning = false) {
    await until(() => state(doc).dataset.state === (warning ? 'warning' : 'success') &&
        result(doc).value === expected && rendered(doc).offsetWidth && lines(rendered(doc)) === expected, 'preview');
    check(source(doc).value === input && lines(editor(doc)) === input, 'sync');
    check(result(doc).readOnly && !rendered(doc).isContentEditable, 'selection');
    check(!!read(doc, '#htmlFormatterAdvisory').offsetWidth === warning, 'recovery');
    check(!read(doc, '#htmlFormatterDownloadBtn').disabled);
}

// Inspect the exact generated file at the download boundary. Suppress the
// native save dialog only for this synthetic action, then restore both APIs.
export async function checkFile(doc, expected) {
    const win = doc.defaultView;
    const anchor = win.HTMLAnchorElement.prototype;
    const originalClick = anchor.click;
    const makeURL = win.URL.createObjectURL;
    const blobs = new Map();
    const files = [];
    try {
        win.URL.createObjectURL = function (data) {
            const url = makeURL.call(this, data);
            blobs.set(url, data);
            return url;
        };
        anchor.click = function () {
            files.push({ name: this.download, data: blobs.get(this.href) });
        };
        press(doc, '#htmlFormatterDownloadBtn');
        check(files.length === 1 && files[0].name === 'formatted.html', 'controls');
        const { data } = files[0];
        check(data instanceof win.Blob && data.type.startsWith('text/html'), 'preview');
        const file = new Uint8Array(await data.arrayBuffer());
        const bytes = new TextEncoder().encode(expected);
        check(file.length === bytes.length && bytes.every((byte, i) => file[i] === byte), 'preview');
    } finally {
        anchor.click = originalClick;
        win.URL.createObjectURL = makeURL;
    }
}
