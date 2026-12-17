export const example = {
    direction: 'row', wrap: 'wrap', justify: 'space-between', align: 'center', gap: '16', width: 'fit'
};

export function expect(condition, reason) {
    if (!condition) throw Error(reason);
}

export const tick = () => new Promise(resolve => setTimeout(resolve, 0));
export const paint = () => new Promise(resolve => requestAnimationFrame(resolve));
export const rect = node => node.getBoundingClientRect();
export const near = (x, y) => Math.abs(x - y) <= 1;

export async function until(condition, reason) {
    const end = Date.now() + 9000;
    while (!condition()) {
        expect(Date.now() < end, reason);
        await new Promise(resolve => setTimeout(resolve, 20));
    }
}

function properties({ direction, wrap, justify, align, gap }) {
    return {
        'display': 'flex', 'flex-direction': direction, 'flex-wrap': wrap,
        'justify-content': justify, 'align-items': align, 'gap': gap + 'px'
    };
}

// Check the actual tokens before browser parsing can discard bad declarations,
// merge duplicates or canonicalize values such as flex-start.
function rule(css, settings) {
    const body = /^\.layout\s*\{([^{}]+)\}$/.exec(css.trim());
    expect(body, 'css');
    const wanted = new Map(Object.entries(properties(settings)));
    const declarations = body[1].trim().split(';');
    expect(declarations.pop() === '' && declarations.length === wanted.size, 'css');
    for (const declaration of declarations) {
        const pair = declaration.split(':').map(token => token.trim());
        expect(pair.length === 2 && wanted.get(pair[0]) === pair[1] && wanted.delete(pair[0]), 'css');
    }
    expect(!wanted.size, 'css');
}

// Use the same sample typography and box decoration. Construct a fresh parent
// and new children, with the requested properties supplied independently.
function measure(ui, settings) {
    const { preview, viewport, doc, win } = ui;
    const panel = rect(preview);
    const requested = settings.width === 'fit' ? viewport.clientWidth : Number(settings.width);
    expect(panel.height > 0 && requested > 0 && preview.children.length === 3, 'preview');
    if (settings.wrap === 'nowrap' && settings.direction === 'row' && viewport.scrollWidth > requested) {
        expect(panel.width >= requested && near(panel.width, viewport.scrollWidth), 'preview');
    } else {
        expect(near(panel.width, requested), 'preview');
    }
    const target = doc.createElement('div');
    target.className = 'flex-preview';
    target.style.cssText = 'position:absolute;top:0;left:0;visibility:hidden;pointer-events:none;margin:0';
    target.style.width = panel.width + 'px';
    target.style.height = panel.height + 'px';
    const expected = properties(settings);
    for (const [key, value] of Object.entries(expected)) target.style.setProperty(key, value);
    for (const item of preview.children) {
        const span = doc.createElement('span');
        span.textContent = item.textContent;
        expect(span.textContent.trim() && rect(item).width > 0 && rect(item).height > 0, 'preview');
        target.append(span);
    }
    viewport.append(target);
    try {
        const computed = win.getComputedStyle(preview);
        const reference = win.getComputedStyle(target);
        for (const property of Object.keys(expected)) {
            const value = reference.getPropertyValue(property);
            expect(value && computed.getPropertyValue(property) === value, 'preview');
        }
        expect(computed.direction === doc.documentElement.dir, 'preview');
        const base = rect(target);
        expect(near(base.width, panel.width) && near(base.height, panel.height), 'preview');
        for (let i = 0; i < 3; i++) {
            const sample = rect(preview.children[i]);
            const wanted = rect(target.children[i]);
            expect(near(sample.left - panel.left, wanted.left - base.left) &&
                near(sample.top - panel.top, wanted.top - base.top) &&
                near(sample.width, wanted.width) && near(sample.height, wanted.height), 'alignment');
        }
    } finally {
        target.remove();
    }
}

export function controls(frame) {
    const doc = frame.contentDocument;
    const win = doc.defaultView;
    const byId = id => doc.getElementById(id);
    const inputs = {
        direction: byId('flexDirection'), wrap: byId('flexWrap'), justify: byId('flexJustify'),
        align: byId('flexAlign'), width: byId('flexWidth'), gap: byId('flexGap'), slider: byId('flexSlider')
    };
    const button = byId('flexCopy');
    const restore = byId('flexReset');
    const result = byId('flexCss');
    const status = byId('flexStatus');
    const preview = byId('flexPreview');
    const viewport = byId('flexViewport');
    const writes = [];

    function edit(name, value) {
        const node = inputs[name];
        expect(node && !node.matches(':disabled') && !node.readOnly && rect(node).width && rect(node).height, 'controls');
        node.focus({ preventScroll: true });
        node.value = value;
        expect(node.value === value, 'controls');
        node.dispatchEvent(new win.Event('input', { bubbles: true }));
        node.dispatchEvent(new win.Event('change', { bubbles: true }));
    }

    function update(changes) {
        for (const [name, value] of Object.entries(changes)) edit(name, value);
    }

    function verify(settings, typed = settings.gap) {
        const values = { ...settings, gap: typed, slider: settings.gap };
        for (const [name, node] of Object.entries(inputs)) {
            expect(!node.matches(':disabled') && node.value === values[name], 'sync');
        }
        expect(!button.disabled && !restore.disabled && result.isConnected &&
            rect(result).width && win.getComputedStyle(result).direction === 'ltr', 'controls');
        const css = result.textContent;
        expect(css === result.innerText, 'css');
        rule(css, settings);
        measure(ui, settings);
        return css;
    }

    function receiver(writeText = text => { writes.push(text); return Promise.resolve(); }) {
        Object.defineProperty(win.navigator, 'clipboard', { configurable: true, value: writeText && { writeText } });
    }

    async function copy(settings, confirmation = 'CSS copied.') {
        const css = verify(settings);
        const before = writes.length;
        button.focus({ preventScroll: true });
        button.click();
        await tick();
        expect(writes.length === before + 1 && writes[before] === css && result.textContent === css, 'copy');
        expect(confirmation && status.innerText === confirmation && rect(status).height > 0, 'copy');
        return writes[before];
    }

    function reset() {
        restore.focus({ preventScroll: true });
        restore.click();
        expect(!status.textContent, 'reset');
        verify(example);
    }

    receiver();
    const ui = { frame, doc, win, inputs, button, restore, viewport, preview, result, status,
        writes, edit, update, verify, receiver, copy, reset };
    return ui;
}

export async function sample(ui, values) {
    const settings = { ...example, ...values };
    ui.update(values);
    expect(!ui.status.textContent, 'sync');
    await ui.copy(settings);
}

// The legacy API reads the selection. Capture that specific range while the
// temporary field still exists, and check that it disappears afterwards.
export function legacy(ui, succeeds) {
    const attempts = [];
    ui.doc.execCommand = command => {
        const field = ui.doc.activeElement;
        attempts.push({
            command, hidden: field.getAttribute('aria-hidden') === 'true',
            masked: field.hasAttribute('data-clarity-mask'), readOnly: field.readOnly,
            text: field.value?.slice(field.selectionStart, field.selectionEnd)
        });
        return succeeds;
    };
    return expected => {
        expect(!ui.doc.querySelector('textarea') && attempts.length === (expected ? 1 : 0), 'recovery');
        if (!expected) return;
        const [attempt] = attempts;
        expect(attempt.command === 'copy' && attempt.hidden && attempt.masked &&
            attempt.readOnly && attempt.text === expected, 'recovery');
    };
}

export async function deny(ui, settings, notice) {
    const css = ui.verify(settings);
    const attempts = [];
    ui.receiver(text => {
        attempts.push(text);
        return Promise.reject(new Error('denied'));
    });
    const checkLegacy = legacy(ui, false);
    ui.button.focus({ preventScroll: true });
    ui.button.click();
    await tick();
    expect(attempts.length === 1 && attempts[0] === css, 'copy');
    checkLegacy(css);
    const selection = ui.win.getSelection();
    expect(ui.doc.activeElement === ui.button && selection.toString() === css &&
        ui.result.contains(selection.anchorNode) && ui.result.contains(selection.focusNode), 'selection');
    expect(notice && ui.status.innerText === notice && rect(ui.status).height, 'recovery');
    ui.receiver();
}
