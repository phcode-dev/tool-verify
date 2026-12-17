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

// Coordinates read from the drawings on the six buttons. Keep the expected
// values independent of both the DOM at run time and the copied CSS.
export const outline = {
    triangle: '50,0 100,100 0,100',
    diamond: '50,0 100,50 50,100 0,50',
    star: '50,0 62,35 100,38 70,60 81,100 50,77 19,100 30,60 0,38 38,35',
    hexagon: '25,0 75,0 100,50 75,100 25,100 0,50',
    banner: '0,0 100,0 85,50 100,100 0,100 15,50',
    arrow: '0,30 60,30 60,0 100,50 60,100 60,70 0,70'
};

export function controls(frame) {
    const win = frame.contentWindow, doc = win.document;
    const get = id => doc.getElementById('clip' + id);
    const dots = () => Array.from(get('Stage').querySelectorAll('button'));
    const choose = (attribute, name) => {
        const sel = '[data-' + attribute + '="' + name + '"]';
        doc.querySelector(sel).click();
        expect(doc.querySelector(sel).getAttribute('aria-pressed') === 'true', 'selection');
    };
    const shape = name => choose('shape', name);
    const format = name => choose('frame', name);
    const field = (name, number) => {
        const input = get(name);
        input.value = String(number);
        input.dispatchEvent(new win.Event(name === 'Point' ? 'change' : 'input', { bubbles: true }));
    };
    function select(number) {
        field('Point', number - 1);
        expect(dots()[number - 1].getAttribute('aria-pressed') === 'true', 'selection');
    }
    function key(index, name, shiftKey = false) {
        const el = dots()[index];
        el.focus({ preventScroll: true });
        const event = new win.KeyboardEvent('keydown', { key:name, bubbles:true, shiftKey, cancelable:true });
        expect(!el.dispatchEvent(event) && doc.activeElement === el, 'focus');
    }
    function check(coords) {
        const pairs = coords.split(' ').map(token => token.split(',').map(Number));
        const style = 'polygon(' + pairs.map(([x,y]) => x + '% ' + y + '%').join(', ') + ')';
        const declaration = 'clip-path: ' + style + ';';
        expect(get('Css').textContent === declaration && !get('Copy').disabled, 'css');
        const picture = get('Image'), ref = picture.getBoundingClientRect();
        expect(win.getComputedStyle(picture).clipPath === style && ref.width && ref.height, 'preview');
        const handles = dots();
        expect(handles.length === pairs.length && get('Point').options.length === pairs.length, 'sync');
        const index = get('Point').selectedIndex;
        for (const [i, handle] of handles.entries()) {
            const r = handle.getBoundingClientRect();
            const [x, y] = pairs[i];
            expect(Math.abs(r.x + r.width / 2 - ref.x - ref.width * x / 100) < 1 &&
                Math.abs(r.y + r.height / 2 - ref.y - ref.height * y / 100) < 1, 'alignment');
            expect(handle.getAttribute('aria-pressed') === String(i === index), 'selection');
        }
        expect(get('X').valueAsNumber === pairs[index][0] && get('Y').valueAsNumber === pairs[index][1], 'sync');
        return declaration;
    }
    const writes = [];
    function clipboard(writeText = async text => { writes.push(text); }) {
        Object.defineProperty(win.navigator, 'clipboard', { configurable:true, value: writeText && { writeText } });
    }
    clipboard();
    async function copy(label) {
        const n = writes.length;
        const expected = get('Css').textContent;
        get('Copy').focus({ preventScroll:true });
        get('Copy').click();
        await until(() => get('Status').textContent === (label || get('Copied').textContent), 'copy');
        expect(writes.length === n + 1 && writes[n] === expected, 'copy');
    }
    return { win, doc, get, shape, format, select, key, field, dots, check, copy, clipboard, writes };
}

export async function sweep(ui, item) {
    const { shape, frame } = item.values;
    ui.shape(shape);
    ui.format(frame);
    ui.check(outline[shape]);
    const box = ui.get('Image').getBoundingClientRect();
    expect(Math.abs(box.width / box.height - (frame === 'square' ? 1 : 16 / 9)) < 0.01, 'preview');
    await ui.copy();
}
