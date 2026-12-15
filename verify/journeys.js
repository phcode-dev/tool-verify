import { added, names, layer, presets, pause, requireValue as expect } from './controls.js';
import { exerciseWidths, translatedControls, changePage } from './locales.js';

const { Soft, Top, Bottom, Inner } = presets;
const recolor = (shade, color) => layer(shade.values, shade.inside, color);
const tint = '#B07520';

async function factory(ui) {
    await ui.copy(ui.check([Soft]));
    ui.click('Add');
    ui.click('Bottom');
    ui.typeNumber('Hex', tint);
    ui.click('Dark');
    await ui.copy(ui.check([Soft, recolor(Bottom, tint)], 1, true));
    ui.click('Reset');
    ui.clear();
    ui.check([Soft]);
    await exerciseWidths(ui, true);
}

function gallery(ui) {
    for (const key of ['Bottom', 'Top', 'Inner', 'Soft']) {
        ui.click(key);
        ui.check([presets[key]]);
        for (const button of Object.keys(presets)) {
            expect(ui.get(button).getAttribute('aria-pressed') === String(button === key), 'controls');
        }
    }
}

async function stack(ui) {
    ui.click('Add');
    ui.check([Soft, added], 1);
    ui.click('Top');
    ui.typeNumber('Hex', '#703842');
    const middle = recolor(Top, '#703842');
    ui.click('Add');
    ui.typeNumber('Hex', tint);
    const last = recolor(added, tint);
    ui.check([Soft, middle, last], 2);
    ui.edit('Layer', 0, 'change');
    ui.typeNumber('Spread', 19);
    const first = layer([0,12,28,19,24]);
    ui.check([first, middle, last]);
    ui.edit('Layer', 1, 'change');
    ui.check([first, middle, last], 1);
    ui.click('Inner');
    await ui.copy(ui.check([first, Inner, last], 1));
    ui.click('Remove');
    ui.clear();
    await ui.copy(ui.check([first, last], 1));
}

function capacity(ui) {
    const layers = [Soft];
    ui.click('Remove');
    ui.check(layers);
    for (let n = 1; n <= 4; n++) {
        ui.click('Add');
        if (n < 4) layers.push(added);
        ui.check(layers, layers.length - 1);
    }
    expect(ui.doc.documentElement.scrollWidth <= ui.win.innerWidth + 1, 'overflow');
    while (layers.length > 1) {
        ui.click('Remove');
        layers.pop();
        ui.check(layers, layers.length - 1);
    }
}

function pigment(ui) {
    for (const [typed, color] of [['#abc','#AABBCC'], ['c86','#CC8866'], ['0ab309','#0AB309'], ['#b07520',tint]]) {
        ui.typeNumber('Hex', typed);
        ui.check([recolor(Soft, color)]);
    }
    for (const bad of ['#1', '', '42dz35', '#112233FF', 'abcd']) {
        ui.typeNumber('Hex', bad);
        ui.check([recolor(Soft, tint)]);
    }
    ui.edit('Color', '#37a690');
    ui.check([recolor(Soft, '#37A690')]);
}

async function limits(ui) {
    const values = [...Soft.values];
    const bounds = [[-100,100], [-100,100], [0,150], [-50,50], [0,100]];
    for (const [i, key] of names.entries()) {
        const [lo, hi] = bounds[i];
        for (const [value, expected] of [[lo-2,lo],[lo,lo],[lo+1,lo+1],[hi-1,hi-1],[hi,hi],[hi+2,hi],
            [8.6,9],['',9],[-2.7,lo < 0 ? -3 : 0]]) {
            ui.typeNumber(key, value);
            values[i] = expected;
            ui.check([layer(values)]);
        }
        const group = ui.get(key).closest('.shadow-value');
        const unit = group.querySelector('span');
        const unitText = ui.doc.createRange();
        unitText.selectNodeContents(unit);
        expect(unitText.getClientRects().length === 1 && unit.textContent.trim() === (key === 'Opacity' ? '%' : 'px') &&
            unit.getBoundingClientRect().height <= group.getBoundingClientRect().height + 1 &&
            group.scrollWidth <= group.clientWidth + 1, 'bounds');
    }
    for (const margin of [-1,0,1]) {
        for (const edge of [0,1]) {
            const inputs = bounds.map(pair => pair[edge] + (edge ? -margin : margin));
            names.forEach((key, i) => ui.typeNumber(key, inputs[i]));
            ui.check([layer(bounds.map(pair => pair[edge] + (edge ? -1 : 1) * Math.max(0, margin)))]);
        }
    }
    const hard = [100,100,0,0,100];
    names.forEach((key, i) => ui.typeNumber(key, hard[i]));
    await ui.copy(ui.check([layer(hard)]));
    const stage = ui.get('Stage').getBoundingClientRect();
    const tile = ui.get('Preview').getBoundingClientRect();
    const offset = 100 * tile.width / ui.get('Preview').offsetWidth;
    expect(tile.width > 0 && !ui.get('Zoom').hidden &&
        tile.right + offset <= stage.right + 1 && tile.bottom + offset <= stage.bottom + 1, 'preview');
}

function slider(ui) {
    const values = [...Soft.values];
    for (const [i, key] of names.entries()) {
        values[i] = [-44,35,78,-23,13][i];
        ui.edit(key + 'Slider', values[i]);
        ui.check([layer(values)]);
        ui.edit(key, ++values[i]);
        ui.check([layer(values)]);
    }
}

function surface(ui) {
    const background = () => ui.win.getComputedStyle(ui.get('Stage')).backgroundColor;
    const start = background();
    ui.click('Inner');
    ui.check([Inner]);
    ui.click('Dark');
    expect(background() !== start, 'theme');
    ui.check([Inner], 0, true);
    ui.click('Dark');
    expect(background() === start, 'theme');
    ui.check([Inner]);
}

// Inspect the text delivered to each clipboard API without relying on host permissions.
function interceptLegacy(ui, accepted) {
    const calls = [];
    ui.doc.execCommand = action => {
        const field = ui.doc.querySelector('textarea[aria-hidden="true"]');
        calls.push({ action, text: field?.value, masked: field?.dataset.clarityMask === 'true',
            selected: field?.readOnly && field.selectionStart === 0 && field.selectionEnd === field.value.length });
        return accepted;
    };
    return expected => {
        const [call] = calls;
        expect(calls.length === 1 && call.action === 'copy' && call.text === expected &&
            call.masked && call.selected && !ui.doc.querySelector('textarea'), 'recovery');
    };
}

async function recovery(ui, reject) {
    await ui.copy(ui.check([Soft]));
    ui.click('Add');
    ui.click('Inner');
    ui.clear();
    const css = ui.check([Soft, Inner], 1);
    const attempts = [];
    ui.clipboard(reject ? text => { attempts.push(text); return Promise.reject(Error()); } : null);
    const verify = interceptLegacy(ui, !reject);
    ui.get('Copy').focus({ preventScroll: true });
    ui.click('Copy');
    await pause(0);
    verify(css);
    expect(ui.doc.activeElement === ui.get('Copy'), 'recovery');
    if (reject) {
        expect(attempts.length === 1 && attempts[0] === css && !ui.copied() &&
            ui.get('Status').textContent === 'Copying is blocked. Copy the selected CSS manually.' &&
            ui.win.getSelection().toString() === css, 'selection');
    } else {
        expect(ui.copied() && ui.get('Status').textContent === 'CSS copied.', 'recovery');
    }
    ui.clipboard();
    ui.click('Bottom');
    ui.clear();
    await ui.copy(ui.check([Soft, Bottom], 1));
}

async function interrupted(ui) {
    await ui.copy(ui.check([Soft]));
    let current = Soft;
    for (const reject of [false, true]) {
        let finish, received;
        const verify = interceptLegacy(ui, false);
        ui.clipboard(text => new Promise((yes, no) => {
            received = text;
            finish = reject ? no : yes;
        }));
        const before = ui.check([current]);
        ui.click('Copy');
        expect(before === received, 'copy');
        const next = reject ? 'Top' : 'Bottom';
        current = presets[next];
        ui.click(next);
        finish();
        await pause(0);
        if (reject) verify(before);
        ui.check([current]);
        ui.clear();
        expect(!ui.win.getSelection().toString(), 'selection');
    }
    ui.clipboard();
    await ui.copy(ui.check([current]));
}

async function metrics(ui) {
    const calls = [];
    ui.win.gtag = (...args) => calls.push(args);
    await ui.copy(ui.check([Soft]));
    ui.click('Add');
    ui.click('Inner');
    ui.typeNumber('Hex', tint);
    ui.clear();
    const second = recolor(Inner, tint);
    const css = ui.check([Soft, second], 1);
    await ui.copy(css);
    await ui.copy(css);
    ui.edit('Opacity', 61);
    ui.clear();
    await ui.copy(ui.check([Soft, layer([0,3,8,0,61], true, tint)], 1));
    expect(calls.length === 2 && ['tool_engaged', 'tool_success'].every((event, i) => {
        const [verb, key, data] = calls[i];
        return calls[i].length === 3 && verb === 'event' && key === event &&
            Object.keys(data).length === 2 && data.tool_id === 'box_shadow_generator' && data.action === 'copy_css';
    }), 'events');
}

export const journeys = {
    factory, gallery, stack, capacity, pigment, limits, slider, surface,
    switch: changePage, disclosures: translatedControls,
    legacy: ui => recovery(ui, false), denied: ui => recovery(ui, true), interrupted, metrics
};
