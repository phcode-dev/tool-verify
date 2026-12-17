import { pages, bundle } from './plan.js';

export const frame = document.querySelector('iframe');
export function check(value, reason = 'controls') {
    if (!value) throw Error(reason);
}
export const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
export async function until(predicate, reason = 'timeout') {
    const limit = Date.now() + 12000;
    while (!await predicate()) {
        check(Date.now() < limit, reason);
        await pause(40);
    }
}
export const read = (doc, selector) => doc.querySelector(selector);
export const output = doc => read(doc, '#bulkOutput');
export const press = (doc, selector) => read(doc, selector).click();
export async function labels(locale) {
    const response = await fetch(bundle(locale));
    check(response.ok, 'translation');
    return (await response.json()).strings;
}
export async function open(locale = 'en', ready = true) {
    frame.width = 1180;
    frame.height = 880;
    const previous = frame.contentDocument;
    const { path } = pages.find(item => item.locale === locale);
    frame.src = path;
    await until(() => {
        const next = frame.contentDocument;
        return next && next !== previous && next.location.pathname === path && output(next);
    }, 'navigation');
    const doc = frame.contentDocument;
    if (ready) await until(() => single(doc).length === 36 && read(doc, 'button.language-option.active'));
    return doc;
}
export async function pending(index, run) {
    await until(async () => (await fetch('/waiting/' + index)).ok, 'initial');
    try {
        await run();
    } finally {
        check((await fetch('/resume/' + index)).ok, 'sync');
    }
}
export function setField(doc, selector, value) {
    const field = read(doc, selector);
    field.value = value;
    for (const type of ['input', 'change']) {
        field.dispatchEvent(new doc.defaultView.Event(type, { bubbles: true }));
    }
}
export const single = doc => read(doc, '#uuidDisplay').textContent;
export function setOptions(doc, uppercase, compact) {
    for (const [id, selected] of [['#uppercaseCheckbox', uppercase], ['#noHyphensCheckbox', compact]]) {
        const node = read(doc, id);
        if (node.checked !== selected) node.closest('label').click();
        check(node.checked === selected);
    }
}
export function generate(doc, count) {
    setField(doc, '#bulkCount', count);
    press(doc, '#bulkGenerateBtn');
    return output(doc).value;
}
export function menu(doc, selector) {
    const toggle = [...doc.querySelectorAll('.language-selector-btn')].find(button => button.offsetWidth);
    check(toggle, 'language');
    toggle.click();
    const option = read(doc, '.language-selector.open ' + selector);
    check(option && option.offsetWidth, 'language');
    option.click();
}
export async function change(doc, locale) {
    const expected = await labels(locale);
    menu(doc, 'button[data-lang="' + locale + '"]');
    await until(() => frame.contentDocument === doc && doc.documentElement.lang.toLowerCase() === locale &&
        read(doc, '#generateBtn').textContent.trim() === expected.TOOL_UUID_GENERATE_NEW.trim() &&
        read(doc, 'button.language-option.active').dataset.lang === locale, 'language');
    return expected;
}

// Intercept only this frame's clipboard. Never read the system clipboard.
export function clipboard(doc, writeText, fallback = () => false) {
    Object.defineProperty(doc.defaultView.navigator, 'clipboard', { configurable: true, value: { writeText } });
    doc.execCommand = fallback;
}
