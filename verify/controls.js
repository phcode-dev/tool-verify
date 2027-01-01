import { waitForHold } from './navigation.js';

export function ok(test, reason = 'controls') {
    if (!test) throw Error(reason);
}

export const pause = ms => new Promise(done => setTimeout(done, ms));

export async function until(check, code = 'action-timeout') {
    const deadline = performance.now() + 11500;
    while (!check()) {
        ok(performance.now() < deadline, code);
        await pause(35);
    }
}

export async function during(index, action) {
    await waitForHold(index, 11200);
    try {
        await action();
    } finally {
        ok((await fetch('/resume/' + index)).status === 204, 'startup-timeout');
    }
}

export const shown = node => Boolean(node?.getClientRects().length && node.getBoundingClientRect().height);
export const paint = () => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));

export function checkTarget(node) {
    const rect = node.getBoundingClientRect();
    ok(rect.width >= 44 && rect.height >= 44, 'bounds');
}

export function picker(doc, input, parts, name, drop = false) {
    const win = doc.defaultView;
    const data = new win.DataTransfer();
    data.items.add(new win.File([parts], name));
    if (drop) {
        for (const type of ['dragover','drop']) {
            const hit = new win.DragEvent(type, { bubbles:true, cancelable:true, dataTransfer:data });
            ok(!input.dispatchEvent(hit), 'selection');
        }
        data.items.clear();
    } else {
        input.files = data.files;
        input.dispatchEvent(new win.Event('change', {bubbles:true}));
    }
}

export function typeIn(doc, target, value) {
    const win = doc.defaultView;
    ok(shown(target), 'selection');
    if (target.matches('textarea')) {
        target.value = value;
        target.dispatchEvent(new win.Event('input', {bubbles:true}));
    } else {
        target.focus();
        const box = new win.DataTransfer();
        box.setData('text/plain', value);
        const edit = new win.Event('paste', {bubbles:true, cancelable:true});
        Object.defineProperty(edit, 'clipboardData', { value:box });
        ok(!target.dispatchEvent(edit), 'events');
    }
}

