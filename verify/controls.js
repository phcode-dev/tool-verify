export function expect(condition, code = 'controls') {
    if (!condition) throw Error(code);
}

export const delay = ms => new Promise(done => setTimeout(done, ms));
export async function wait(test, code = 'action-timeout') {
    const until = performance.now() + 8000;
    while (!test()) {
        expect(performance.now() < until, code);
        await delay(25);
    }
}

export const visible = node => !!node?.getClientRects().length;
export const same = (a, b, issue = 'sync') => expect(JSON.stringify(a) === JSON.stringify(b), issue);
export const keys = ['Original', 'Revised'];
export function pair(pattern) {
    const original = 'north\ncenter\nsouth';
    return ({
        swap: [original, 'north\ncentre\nsouth'],
        extra: [original, 'north\ncenter\neast\nsouth'],
        less: [original, 'north\nsouth'],
        space: [original, 'north\n center\nsouth'],
        equal: [original, original],
        eol: [original, original + '\n'],
        accent: ['São Paulo\nकिताब', 'São Paulo\nकिताबें']
    })[pattern];
}

export function watchCopies({ win, doc }, denied = false) {
    const values = [];
    Object.defineProperty(win.navigator, 'clipboard', { configurable: true, value: {
        async writeText(data) {
            if (denied) throw new win.DOMException('Denied', 'NotAllowedError');
            values.push(data);
        }
    } });
    if (denied) doc.execCommand = action => {
        expect(action === 'copy' && doc.activeElement.hasAttribute('data-clarity-mask'), 'copy');
        const field = doc.activeElement;
        values.push(field.value.slice(field.selectionStart, field.selectionEnd));
        return true;
    };
    return values;
}
