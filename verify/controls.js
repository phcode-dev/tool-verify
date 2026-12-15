export const names = ['X', 'Y', 'Blur', 'Spread', 'Opacity'];
export const ink = '#1E293B';
export const layer = (values, inside = false, color = ink) => ({ values, inside, color });
export const presets = {
    Soft: layer([0, 12, 28, -6, 24]),
    Top: layer([0, -10, 10, -8, 40]),
    Bottom: layer([0, 10, 10, -8, 40]),
    Inner: layer([0, 3, 8, 0, 24], true)
};
export const added = layer([0, 2, 4, 0, 16]);
export const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
export function requireValue(ok, reason) {
    if (!ok) throw Error(reason);
}
export async function until(ready, reason) {
    const end = Date.now() + 10000;
    while (!ready()) {
        requireValue(Date.now() < end, reason);
        await pause(25);
    }
}

// Generate the expected declaration from the requested settings, never from the output.
export function css(layers) {
    const parts = layers.map(({ values: [x, y, radius, spread, opacity], inside, color }) => {
        const channels = color.slice(1).match(/../g).map(byte => parseInt(byte, 16));
        const lengths = [x, y, radius, spread].map(n => n + 'px');
        return [inside && 'inset', ...lengths, 'rgb(' + channels.join(' ') + ' / ' + opacity + '%)']
            .filter(Boolean).join(' ');
    });
    return 'box-shadow: ' + parts.join(',\n  ') + ';';
}

export function controls(frame) {
    const win = frame.contentWindow;
    const doc = win.document;
    const get = key => doc.getElementById('shadow' + key);
    function edit(key, value, type = 'input') {
        const input = get(key);
        input.value = String(value);
        input.dispatchEvent(new win.Event(type, { bubbles: true }));
    }
    function typeNumber(key, value) {
        const field = get(key);
        field.focus({ preventScroll: true });
        edit(key, value);
        field.blur();
    }
    function check(layers, active = 0, dark = false) {
        const item = layers[active];
        const expected = css(layers);
        requireValue(get('Css').textContent === expected, 'css');
        const probe = doc.createElement('div');
        probe.style.cssText = expected;
        doc.body.append(probe);
        const shadow = win.getComputedStyle(probe).boxShadow;
        probe.remove();
        requireValue(shadow !== 'none' && win.getComputedStyle(get('Preview')).boxShadow === shadow, 'preview');
        for (const [i, key] of names.entries()) {
            requireValue(get(key).value === String(item.values[i]) && get(key + 'Slider').value === get(key).value, 'sync');
        }
        requireValue(get('Hex').value === item.color && get('Color').value === item.color.toLowerCase() &&
            get('Inset').checked === item.inside, 'controls');
        requireValue(get('Dark').checked === dark && get('Stage').classList.contains('is-dark') === dark, 'theme');
        requireValue(get('Layer').value === String(active) && get('Layer').selectedIndex === active && get('Layer').options.length === layers.length &&
            get('Add').disabled === (layers.length === 4) && get('Remove').disabled === (layers.length === 1), 'layer');
        return expected;
    }
    const click = key => get(key).click();
    const mark = (key, on) => { if (get(key).checked !== on) click(key); };
    const writes = [];
    const receiver = text => { writes.push(text); return Promise.resolve(); };
    function clipboard(writeText = receiver) {
        Object.defineProperty(win.navigator, 'clipboard', { configurable: true, value: writeText && { writeText } });
    }
    clipboard();
    const copied = () => get('Copy').classList.contains('is-copied');
    function clear() {
        requireValue(!copied() && !get('Status').textContent, 'copy');
    }
    async function copy(expected, message = 'CSS copied.') {
        const n = writes.length;
        click('Copy');
        await pause(0);
        requireValue(writes.length === n + 1 && writes[n] === expected && copied() && get('Status').textContent === message, 'copy');
    }
    return { win, doc, get, check, click, mark, edit, typeNumber, clipboard, writes, copied, clear, copy };
}

export async function sweep(ui, sample) {
    names.forEach((key, i) => ui.edit(key + (i % 2 ? 'Slider' : ''), sample.values[i]));
    ui.mark('Inset', sample.inside);
    ui.clear();
    await ui.copy(ui.check([layer(sample.values, sample.inside)]));
}
