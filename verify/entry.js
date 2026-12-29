import { pages } from './plan.js';
import { expect, wait, keys, same, visible } from './controls.js';
import { waitForHold } from './navigation.js';

export async function pauseFor(slot, action) {
    await waitForHold(slot, 8000);
    try { if (action) await action(); }
    finally { expect((await fetch('/resume/' + slot)).status === 204, 'startup-timeout'); }
}

export async function visit(frame, width, outage) {
    localStorage.removeItem('phcode-language');
    const previous = frame.contentDocument;
    const path = (outage ? '/outage' : '') + pages[0].path;
    frame.width = width;
    frame.height = 860;
    frame.src = path;
    await wait(() => {
        const next = frame.contentDocument;
        return next && next !== previous && next.location.pathname === path &&
            next.getElementById('tcOriginal') && next.querySelector('footer');
    }, 'navigation');
    const win = frame.contentWindow, doc = frame.contentDocument;
    const get = suffix => doc.getElementById('tc' + suffix);
    const side = (i, suffix = '') => get(keys[i] + suffix);
    const content = i => get('Pane' + keys[i])?.querySelector('.cm-content');
    const status = () => get('Summary').textContent;
    function click(action) {
        const button = typeof action === 'string' ? get(action) : action;
        expect(visible(button) && !button.disabled);
        button.click();
    }
    function show(i) {
        const tab = get('Tab' + (keys[i] || 'Changes'));
        if (visible(tab)) click(tab);
    }
    function choose(i, data, file = keys[i] + '.txt', dropped = false) {
        const dt = new win.DataTransfer();
        dt.items.add(new win.File([data], file, { type: 'text/plain' }));
        if (dropped) {
            const drop = new win.Event('drop', { bubbles: true, cancelable: true });
            Object.defineProperty(drop, 'dataTransfer', { value: dt });
            expect(!content(i).dispatchEvent(drop), 'selection');
        } else {
            const field = side(i, 'File');
            field.files = dt.files;
            field.dispatchEvent(new win.Event('change', { bubbles: true }));
        }
    }
    function type(i, text, select = false) {
        show(i);
        const el = content(i);
        expect(visible(el));
        el.focus();
        if (select) {
            const system = /iPhone|iPad|iPod|Mac/.test(win.navigator.userAgent);
            el.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'a', code: 'KeyA', ctrlKey: !system, metaKey: system, bubbles: true, cancelable: true }));
        }
        const dt = new win.DataTransfer();
        dt.setData('text/plain', text);
        const paste = new win.Event('paste', { bubbles: true, cancelable: true });
        Object.defineProperty(paste, 'clipboardData', { value: dt });
        el.dispatchEvent(paste);
    }
    function native(i, text) {
        const area = side(i);
        expect(visible(area));
        area.value = text;
        area.dispatchEvent(new win.Event('input', { bubbles: true }));
    }
    const texts = () => keys.map((_, i) => side(i).value);
    const names = () => keys.map((_, i) => side(i, 'Name').textContent);
    const snapshot = () => [texts(), names(), keys.map((_, i) => side(i, 'Copy').disabled),
        [...get('Merge').querySelectorAll('.cm-changedLine')].map(node => node.textContent)];
    async function ready() {
        await wait(() => content(0) && content(1) && !get('TabChanges').disabled, 'load-timeout');
        expect(frame.contentDocument === doc, 'navigation');
    }
    async function finish() {
        await wait(() => doc.readyState === 'complete' && doc.querySelector('button.language-option'), 'load-timeout');
    }
    async function language() {
        const original = snapshot(), pane = get('Panel').dataset.pane;
        click([...doc.querySelectorAll('.language-selector-btn')].find(visible));
        click(doc.querySelector('.language-selector.open [data-lang="de"]'));
        await wait(() => doc.documentElement.lang.toLowerCase() === 'de', 'language');
        await doc.fonts.ready;
        expect(frame.contentDocument === doc, 'active-language');
        same(get('Panel').dataset.pane, pane);
        same(snapshot(), original, 'active-language');
    }
    return { win, doc, get, side, content, status, click, show, choose, type, native, ready,
        texts, names, snapshot, language, finish };
}
