import { pages, slug } from './plan.js';

export function assert(condition, message='sync') {
    if (!condition) throw Error(message);
}
export async function until(test, message='action-timeout') {
    const start = Date.now();
    while (!await test()) {
        assert(Date.now() - start < 12000, message);
        await new Promise(resolve => setTimeout(resolve, 35));
    }
}

export async function open(frame, preflight, language = 'en', displayed = language) {
    const page = pages.find(choice => choice.lang === language);
    localStorage.removeItem('phcode-language');
    frame.width = 390;
    frame.height = 900;
    const old = frame.contentDocument;
    frame.src = page.path;
    const current = () => {
        const next = frame.contentDocument;
        return next && next !== old && next.location.pathname === page.path && next.querySelector('.tool-help');
    };
    await until(current, 'load-timeout');
    const doc = frame.contentDocument;
    const win = doc.defaultView;
    const get = id => doc.getElementById(id);
    const find = selector => doc.querySelector(selector);
    const lang = code => find('button.language-option[data-lang="'+code+'"]');
    function write(id, value) {
        const target = get(id);
        assert(!target.disabled && !target.readOnly, 'controls');
        target.value = value;
        target.dispatchEvent(new win.Event(target.tagName === 'SELECT' ? 'change' : 'input', { bubbles:true }));
    }
    function click(target) {
        const node = typeof target === 'string' ? get(target) : target;
        assert(node && !node.disabled, 'controls');
        node.click();
    }
    async function change(code) {
        if (doc.documentElement.lang.toLowerCase() !== code) {
            click(lang(code));
            await until(() => frame.contentDocument === doc && doc.documentElement.lang.toLowerCase() === code, 'active-language');
        }
    }
    const ui = { doc, win, frame, get, find, lang, write, click, change };
    if (preflight) await preflight(ui);
    await until(() => doc.readyState === 'complete' && lang('es'), 'load-timeout');
    assert(doc.documentElement.lang.toLowerCase() === displayed, 'page-language');
    assert(find('link[rel=canonical]').href === 'https://phcode.dev' + page.path, 'navigation');
    return ui;
}
export async function withDelay(slot, task) {
    await until(async () => (await fetch('/waiting/'+slot)).ok, 'startup-timeout');
    try { await task(); }
    finally { assert((await fetch('/resume/'+slot)).ok, 'events'); }
}

export async function copy(ui, target, expected, declined = false) {
    let value;
    const { win, doc, click } = ui;
    Object.defineProperty(win.navigator, 'clipboard', { configurable:true, value:{
        writeText: async message => {
            value = message;
            if (declined) throw new win.DOMException('denied','NotAllowedError');
        }
    } });
    if (declined) doc.execCommand = () => false;
    click(target);
    await until(() => typeof expected === 'function' ? expected(value) : value === expected, 'copy');
    if (declined) await until(() => [...doc.querySelectorAll('[role=status],[role=alert],[aria-live],.tool-toast')]
        .some(node => node.getClientRects().length && /blocked|fail|manual|couldn|unable/i.test(node.textContent)), 'copy');
}
