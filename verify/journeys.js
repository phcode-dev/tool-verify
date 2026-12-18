import { deny, example, expect, legacy, near, paint, rect, tick } from './controls.js';
import { resize, switching, switchTo } from './locales.js';

function reachable(ui, control) {
    const box = rect(control);
    const hit = ui.doc.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    expect(ui.doc.activeElement === control && hit && control.contains(hit), 'controls');
}

function inside(box, outer) {
    return box.left >= outer.left - 1 && box.right <= outer.right + 1 &&
        box.top >= outer.top - 1 && box.bottom <= outer.bottom + 1;
}

async function demo(ui) {
    await resize(ui, 1280);
    const children = [...ui.preview.children];
    expect(children.map(node => node.innerText).join(' ') === 'One Two Three', 'labels');
    const area = rect(ui.preview);
    const [left, middle, right] = children.map(rect);
    const style = ui.win.getComputedStyle(ui.preview);
    const inset = parseFloat(style.paddingLeft) + parseFloat(style.borderLeftWidth);
    expect(near(left.left, area.left + inset) && near(right.right, area.right - inset) &&
        left.right < middle.left && middle.right < right.left &&
        [left, middle, right].every(item => near(item.top + item.height / 2, area.top + area.height / 2)), 'alignment');
    const original = await ui.copy(example);
    ui.edit('direction', 'column');
    ui.verify({ ...example, direction: 'column' });
    const [top, center, bottom] = children.map(rect);
    expect(top.bottom < center.top && center.bottom < bottom.top, 'preview');
    const changes = { direction: 'column', wrap: 'nowrap', justify: 'center', align: 'stretch', gap: '37', width: '220' };
    ui.update(changes);
    const edited = await ui.copy(changes);
    expect(edited !== original, 'sync');
    ui.reset();
    expect(await ui.copy(example) === original, 'reset');
    await resize(ui, 320);
    const targets = [...ui.doc.querySelectorAll('.flex-workbench :is(select,input,button,[tabindex="0"])')];
    expect(targets.length === 11, 'controls');
    for (const element of [...targets, ...targets.slice().reverse()]) {
        // Let the scroll settle before moving focus. A pending scroll on iOS
        // can dismiss the selection or leave hit testing at its old position.
        element.scrollIntoView({ block: 'start', behavior: 'instant' });
        await paint();
        element.focus({ preventScroll: true });
        await paint();
        reachable(ui, element);
    }
}

async function limits(ui) {
    const { gap, slider } = ui.inputs;
    expect(gap.type === 'number' && slider.type === 'range' &&
        [gap, slider].every(input => input.min === '0' && input.max === '80'), 'bounds');
    for (const [value, normalized] of [
        ['-1', '0'], ['0', '0'], ['1', '1'], ['38.49', '38'], ['38.5', '39'],
        ['79', '79'], ['80', '80'], ['81', '80'], ['9999', '80'], ['', '16']
    ]) {
        const state = { ...example, gap: normalized };
        ui.edit('gap', value);
        ui.verify(state, value);
        gap.blur();
        await ui.copy(state);
    }
    for (const value of ['0', '80', '13']) {
        ui.edit('slider', value);
        expect(!ui.status.textContent, 'sync');
        await ui.copy({ ...example, gap: value });
    }
    ui.reset();
}

async function manual(ui) {
    await resize(ui, 320);
    await ui.copy(example);
    ui.edit('gap', '11');
    const first = { ...example, gap: '11' };
    const css = ui.verify(first);
    ui.receiver(null);
    expect(!ui.win.navigator.clipboard, 'recovery');
    const fallback = legacy(ui, true);
    ui.button.focus({ preventScroll: true });
    ui.button.click();
    await tick();
    fallback(css);
    expect(ui.status.innerText === 'CSS copied.' && ui.doc.activeElement === ui.button, 'recovery');
    ui.edit('direction', 'column');
    const second = { ...first, direction: 'column' };
    ui.button.scrollIntoView({ block: 'start', behavior: 'instant' });
    await paint();
    await deny(ui, second, 'Your browser blocked copying. Select the CSS and copy it manually.');
    await paint();
    reachable(ui, ui.button);
    expect(ui.win.getSelection().toString() === ui.verify(second), 'selection');
    await ui.copy(second);
    ui.edit('slider', '28');
    expect(!ui.status.textContent, 'recovery');
    await ui.copy({ ...second, gap: '28' });
}

async function spacing(ui) {
    const guide = ui.doc.querySelectorAll('.tool-guide details')[1];
    guide.querySelector('summary').click();
    expect(guide.open && guide.innerText.includes('16 px') && guide.innerText.includes('220 px'), 'labels');
    const grid = ui.doc.querySelector('a.tool-card[href$="/css-grid-generator.html"],a.tool-card[href="css-grid-generator.html"]');
    expect(grid && new URL(grid.href).pathname === '/tools/css-grid-generator.html' && rect(grid).width, 'navigation');
    await resize(ui, 760);
    ui.edit('justify', 'flex-start');
    ui.verify({ ...example, justify: 'flex-start' });
    const items = () => [...ui.preview.children].map(rect);
    const spaces = ([one, two, three]) => [two.left - one.right, three.left - two.right];
    expect(spaces(items()).every(gap => near(gap, 16)), 'alignment');
    ui.edit('justify', 'space-between');
    const css = await ui.copy(example);
    const [a, b] = spaces(items());
    expect(near(a, b) && a > 16, 'alignment');
    ui.edit('width', '220');
    const narrow = { ...example, width: '220' };
    expect(await ui.copy(narrow) === css && items()[2].top > items()[0].bottom, 'wrapping');
    ui.edit('wrap', 'nowrap');
    await ui.copy({ ...narrow, wrap: 'nowrap' });
    const row = items();
    expect(row[0].right < row[1].left && row[1].right < row[2].left &&
        row.every(item => near(item.top + item.height / 2, row[0].top + row[0].height / 2)), 'wrapping');
}

async function stylesheet(ui) {
    const settings = { ...example, direction: 'column', justify: 'flex-start', align: 'flex-start', gap: '21', width: '220' };
    ui.update(settings);
    const css = await ui.copy(settings);
    // Paste the actual payload into an isolated stylesheet. Three 40px boxes
    // plus two 21px gaps need 162px. Only two fit in the shorter container.
    const host = ui.doc.createElement('div');
    host.style.cssText = 'position:fixed;top:0;left:0;visibility:hidden';
    const root = host.attachShadow({ mode: 'open' });
    const style = ui.doc.createElement('style');
    style.textContent = css;
    const parent = ui.doc.createElement('div');
    parent.className = 'layout';
    parent.style.cssText = 'width:300px;height:120px';
    for (let i = 0; i < 3; i++) {
        const item = ui.doc.createElement('div');
        item.style.cssText = 'width:50px;height:40px';
        parent.append(item);
    }
    root.append(style, parent);
    ui.doc.body.append(host);
    try {
        const [one, two, three] = [...parent.children].map(rect);
        expect(near(one.left, two.left) && near(two.top - one.bottom, 21) &&
            three.left >= one.right + 20 && near(three.top, one.top), 'wrapping');
        parent.style.height = '162px';
        const [a, b, c] = [...parent.children].map(rect);
        expect(near(a.left, b.left) && near(b.left, c.left) && near(b.top - a.bottom, 21) &&
            near(c.top - b.bottom, 21) && near(c.bottom, rect(parent).bottom), 'alignment');
    } finally {
        host.remove();
    }
}

async function pending(ui) {
    await ui.copy(example);
    const noRetry = legacy(ui, true);
    for (const rejectFirst of [true, false]) {
        ui.edit('gap', '17');
        const earlier = ui.verify({ ...example, gap: '17' });
        const pendingWrites = [];
        let finish;
        ui.receiver(text => new Promise((resolve, reject) => {
            pendingWrites.push(text);
            finish = rejectFirst ? reject : resolve;
        }));
        ui.button.click();
        expect(pendingWrites.length === 1 && pendingWrites[0] === earlier, 'copy');
        ui.edit('gap', '53');
        const current = { ...example, gap: '53' };
        ui.receiver();
        if (rejectFirst) await ui.copy(current);
        const last = ui.writes.at(-1);
        const count = ui.writes.length;
        ui.inputs.gap.focus({ preventScroll: true });
        const selection = ui.win.getSelection().toString();
        finish();
        await tick();
        noRetry();
        const text = ui.verify(current);
        expect(ui.doc.activeElement === ui.inputs.gap && ui.win.getSelection().toString() === selection &&
            ui.status.innerText === (rejectFirst ? 'CSS copied.' : '') && ui.writes.length === count &&
            ui.writes.at(-1) === last && (!rejectFirst || last === text), 'recovery');
    }
    await ui.copy({ ...example, gap: '53' });
}

async function scrolling(ui, code) {
    await resize(ui, 320);
    ui.edit('width', '320');
    const strings = await switchTo(ui, code);
    const { viewport, preview } = ui;
    const rtl = code === 'ar';
    expect(ui.win.getComputedStyle(viewport).direction === (rtl ? 'rtl' : 'ltr'), 'language');
    ui.verify({ ...example, width: '320' });
    expect(near(rect(preview).width, 320) && viewport.scrollWidth > viewport.clientWidth, 'overflow');
    for (const direction of ['row', 'column']) {
        for (const justify of ['center', 'flex-end']) {
            const settings = { ...example, direction, justify, gap: '80', width: '220', wrap: 'nowrap' };
            ui.update(settings);
            await ui.copy(settings, strings.FLEX_COPIED);
            const across = direction === 'row';
            expect(across ? viewport.scrollWidth > viewport.clientWidth : viewport.scrollHeight > viewport.clientHeight, 'overflow');
            expect(ui.doc.documentElement.scrollWidth <= ui.doc.documentElement.clientWidth + 1, 'overflow');
            for (const last of [false, true, false]) {
                viewport.scrollTo({
                    left: last && across ? (rtl ? -1 : 1) * viewport.scrollWidth : 0,
                    top: last && !across ? viewport.scrollHeight : 0, behavior: 'instant'
                });
                await paint();
                const box = rect(viewport);
                const items = [...preview.children].map(rect);
                expect(inside(items[last ? 2 : 0], box) && !inside(items[last ? 0 : 2], box), 'overflow');
                for (const [one, two] of [[items[0], items[1]], [items[1], items[2]]]) {
                    const space = across ? (rtl ? one.left - two.right : two.left - one.right) : two.top - one.bottom;
                    expect(near(space, 80), 'alignment');
                }
            }
        }
    }
    ui.reset();
    await ui.copy(example, strings.FLEX_COPIED);
}

export const journeys = {
    example: demo, limits, manual, spacing, stylesheet, pending, switching,
    scroll: ui => scrolling(ui, 'en'), reverse: ui => scrolling(ui, 'ar')
};
