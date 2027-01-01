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

export function intercept(win) {
    let block = false, file, copied;
    const downloads = new Map();
    Object.defineProperty(win.navigator, 'clipboard', {configurable:true, value:{
        async writeText(value) {
            if (block) throw new win.DOMException('Blocked', 'NotAllowedError');
            copied = value;
        }
    }});
    const exec = win.document.execCommand?.bind(win.document);
    win.document.execCommand = action => action === 'copy' ? false : exec?.(action);
    const make = win.URL.createObjectURL.bind(win.URL);
    win.URL.createObjectURL = blob => {
        const url = make(blob);
        if (blob instanceof win.Blob) downloads.set(url, blob);
        return url;
    };
    const click = win.HTMLAnchorElement.prototype.click;
    win.HTMLAnchorElement.prototype.click = function () {
        if (!this.download) return click.call(this);
        file = {name:this.download, blob:downloads.get(this.href)};
        downloads.delete(this.href);
    };
    return {
        write(button, denied = false) {
            copied = undefined;
            block = denied;
            button.click();
            return copied;
        },
        save(button) {
            file = undefined;
            button.click();
            ok(file?.blob, 'selection');
            return file;
        }
    };
}
