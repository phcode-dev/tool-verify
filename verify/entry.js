import { ensure, waitFor, view, sample, spaced } from './controls.js';
import { pages } from './plan.js';

async function hold(frame, slot) {
    localStorage.removeItem('phcode-language');
    frame.width = 390;
    frame.height = 840;
    const previous = frame.contentDocument;
    const path = (slot === 5 ? pages[1] : pages[0]).path;
    frame.src = path;
    await waitFor(async () => (await fetch('/waiting/' + slot)).status === 204, 'startup-timeout');
    await waitFor(() => {
        const d = frame.contentDocument;
        return d && d !== previous && d.location.pathname === path &&
            d.readyState !== 'loading' && d.getElementById('xmlFile') &&
            [...d.querySelectorAll('link[rel=stylesheet]')].every(node => node.sheet);
    }, 'load-timeout');
    const ui = view(frame);
    // The child can stop delivering animation frames while its module is held.
    // Let the host paint twice, then check the control in the current document.
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const open = ui.get('OpenBtn');
    const rect = open.getBoundingClientRect();
    ensure(frame.contentDocument === ui.d && open.isConnected && ui.w.getComputedStyle(open).visibility === 'visible' &&
        Math.min(rect.width, rect.height) >= 44, 'controls');
    return ui;
}
async function resume(slot) {
    ensure((await fetch('/resume/' + slot)).status === 204, 'initial');
}

export async function welcome(frame) {
    const ui = await hold(frame, 0);
    try {
        ui.choose();
        ensure(ui.get('File').files.length === 1, 'initial');
    } finally { await resume(0); }
    await ui.done();
    ensure(!ui.get('File').files.length && ui.val('Input') === sample, 'selection');
    await ui.save('shelf.pack_formatted.xml', spaced());
}
export async function basic(frame) {
    const ui = view(frame);
    await waitFor(async () => (await fetch('/waiting/1')).status === 204, 'startup-timeout');
    try {
        ui.click('ClearBtn');
        ui.write('<gift><wrap/></gift>');
        ui.click('FormatBtn');
        const text = '<gift>\n  <wrap/>\n</gift>\n';
        await ui.done(text);
        ensure(ui.get('Input').getClientRects().length && ui.get('Output').getClientRects().length, 'controls');
        await ui.save('formatted.xml', text);
    } finally { await resume(1); }
    await waitFor(ui.loaded, 'load-timeout');
    ensure(ui.val('Input') === '<gift><wrap/></gift>', 'selection');
}
export async function order(frame) {
    for (const slot of [2,3]) {
        const ui = await hold(frame, slot);
        const change = slot === 2 ? '<bookmark/>' : '';
        try {
            ui.choose();
            ui.write('z');
            ui.write(change);
            ensure(!ui.get('File').files.length, 'selection');
        } finally { await resume(slot); }
        await waitFor(ui.loaded, 'load-timeout');
        ensure(ui.val('Input') === change, 'selection');
        if (change) {
            ui.click('FormatBtn');
            await ui.done(change + '\n');
        } else ensure(!ui.val('Output') && ui.get('DownloadBtn').disabled, 'reset');
    }
}
export async function boot(frame) {
    const ui = await hold(frame, 4);
    try {
        const buttons = [...ui.d.querySelectorAll('.xml-workbench button')].filter(b => b.getClientRects().length);
        ensure(buttons.length >= 6 && buttons.every(b => b.disabled), 'initial');
    } finally { await resume(4); }
    await waitFor(ui.loaded, 'load-timeout');
    ui.click('ExampleBtn');
    await waitFor(() => ui.val('Output').includes('Phoenix Notes'));
    ui.click('ClearBtn');
    ensure(!ui.val('Input') && !ui.val('Output'), 'reset');
}
export async function messages(frame) {
    const ui = await hold(frame, 5);
    const groups = [...ui.d.querySelectorAll('.tool-guide-row')].filter(row => row.querySelector('.tool-accordion-toggle'));
    try {
        await waitFor(() => !ui.get('ExampleBtn').disabled);
        ensure(groups.length === 2, 'controls');
        for (const group of groups) {
            const action = group.querySelector('.tool-accordion-toggle');
            action.click();
            ensure(!group.querySelector('details:not([open])'), 'controls');
        }
        ui.choose();
        await ui.done();
    } finally { await resume(5); }
    await waitFor(ui.loaded, 'load-timeout');
    const { strings } = await fetch(pages[0].delays[5]).then(r => r.json());
    await waitFor(() => ui.get('Status').textContent === strings.TOOL_XML_READY, 'translation');
    for (const group of groups) {
        const action = group.querySelector('.tool-accordion-toggle');
        ensure(!group.querySelector('details:not([open])') && action.title === strings.PRICING_FAQ_COLLAPSE_ALL &&
            action.getAttribute('aria-label') === action.title, 'labels');
    }
    ensure(!ui.w.performance.getEntriesByType('resource').some(r =>
        /^\/strings\/translated\/(en|es)\.json$/.test(new URL(r.name).pathname)), 'labels');
}
