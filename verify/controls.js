export const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
export function expect(ok, reason) {
    if (!ok) throw Error(reason);
}
export async function until(ready, reason) {
    const end = Date.now() + 9000;
    while (!ready()) {
        expect(Date.now() < end, reason);
        await pause(20);
    }
}

// Independent long division of decimal fractions. Work out digits from
// remainders, then use the seventh digit to round the six shown in CSS.
function fraction(text) {
    const [integer, tail = ''] = text.replace(/^-/, '').split('.');
    return [BigInt(integer + tail), 10n ** BigInt(tail.length)];
}
export function answer(from, text, base) {
    const [amount, scale] = fraction(text);
    const [size, divisor] = fraction(base);
    const [a, b] = from === 'px' ? [amount * divisor, scale * size] : [amount * size, scale * divisor];
    let whole = a / b;
    let rest = a % b;
    const digits = [];
    while (rest && digits.length < 6) {
        rest *= 10n;
        digits.push(Number(rest / b));
        rest %= b;
    }
    if (rest * 10n / b >= 5n) {
        while (digits.at(-1) === 9) digits.pop();
        if (digits.length) digits[digits.length - 1]++;
        else whole++;
    }
    while (digits.at(-1) === 0) digits.pop();
    const sign = text.startsWith('-') && (whole || digits.length) ? '-' : '';
    return { number: sign + whole + (digits.length ? '.' + digits.join('') : ''), exact: rest === 0n };
}

export function controls(frame) {
    const win = frame.contentWindow;
    const doc = win.document;
    const get = id => doc.getElementById(id);
    const field = unit => get(unit === 'root' ? 'rootSize' : unit + 'Value');
    const result = () => get('cssValue').textContent;
    const status = () => get('conversionStatus').textContent;
    const copyButton = get('copyValue');
    const rows = [...doc.querySelectorAll('#typeScale button[data-px]')];
    function edit(unit, text) {
        const input = field(unit);
        expect(!input.disabled && !input.readOnly && input.getClientRects().length, 'controls');
        input.focus({ preventScroll: true });
        input.value = text;
        input.dispatchEvent(new win.Event('input', { bubbles: true }));
        expect(input.value === text, 'sync');
    }
    function check(css) {
        const unit = css.endsWith('px') ? 'px' : 'rem';
        expect(result() === css && field(unit).value + unit === css && !copyButton.disabled &&
            get('cssValue').getClientRects().length && win.getComputedStyle(get('cssValue')).direction === 'ltr', 'css');
        expect(!doc.querySelector('#converter [aria-invalid="true"]') && rows.every(row => !row.disabled), 'controls');
    }
    function invalid(bad, cleared, message) {
        const invalidFields = doc.querySelectorAll('#converter [aria-invalid="true"]');
        expect(invalidFields.length === 1 && invalidFields[0] === field(bad) &&
            !field(cleared).value && !result() && !get('calculation').textContent && copyButton.disabled &&
            message && status() === message && get('conversionStatus').getClientRects().length &&
            rows.every(row => row.disabled === (bad === 'root')), 'bounds');
    }
    function reset() {
        get('resetValues').click();
        initial();
    }
    function initial() {
        check('1.5rem');
        expect(field('px').value === '24' && field('root').value === '16' && !status(), 'reset');
    }
    const writes = [];
    function clipboard(writeText = text => { writes.push(text); return Promise.resolve(); }) {
        Object.defineProperty(win.navigator, 'clipboard', { configurable: true, value: writeText && { writeText } });
    }
    clipboard();
    async function copy(css, message = 'Copied') {
        const count = writes.length;
        check(css);
        copyButton.focus({ preventScroll: true });
        copyButton.click();
        await pause(0);
        expect(writes.length === count + 1 && writes[count] === css && status() === message, 'copy');
    }
    function intercept(accept) {
        const calls = [];
        doc.execCommand = verb => {
            const box = doc.querySelector('textarea[readonly][aria-hidden="true"]');
            calls.push({ verb, text: box?.value.slice(box.selectionStart, box.selectionEnd), mask: box?.dataset.clarityMask });
            return accept;
        };
        return text => {
            expect(!doc.querySelector('textarea') && calls.length === (text ? 1 : 0), 'recovery');
            if (text) expect(calls[0].verb === 'copy' && calls[0].mask === 'true' && calls[0].text === text, 'recovery');
        };
    }
    return { win, doc, get, rows, field, result, status, check, initial, edit, invalid, reset,
        clipboard, intercept, copyButton, copy };
}

export async function sweep(ui, sample) {
    const { from, base, text, suffix } = sample.values;
    const raw = suffix ? ' ' + text + ' ' + from.toUpperCase() + ' ' : text;
    const root = suffix ? base + ' PX' : base;
    ui.edit('root', root);
    ui.edit(from, raw);
    const { number, exact } = answer(from, text, base);
    const relation = exact ? '=' : '≈';
    const operation = from === 'px' ? '÷' : '×';
    const equation = [Number(text), operation, base, relation].join(' ');
    expect(!ui.status() && ui.get('relation').textContent === relation &&
        ui.get('calculation').textContent === equation && ui.field('root').value === root, 'sync');
    await ui.copy(number + (from === 'px' ? 'rem' : 'px'));
}
