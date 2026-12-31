import { ensure, waitFor, view, sample } from './controls.js';
import { pages, toJson } from './plan.js';

async function hold(frame, slot) {
    localStorage.removeItem('phcode-language');
    frame.width = 390;
    frame.height = 840;
    frame.src = (slot === 5 ? pages[1] : pages[0]).path;
    await waitFor(async () => (await fetch('/waiting/' + slot)).status === 204, 'startup-timeout');
    await waitFor(() => {
        const d = frame.contentDocument;
        return d && d.readyState !== 'loading' && d.getElementById('cjFile') &&
            [...d.querySelectorAll('link[rel=stylesheet]')].every(node => node.sheet);
    }, 'load-timeout');
    const ui = view(frame);
    await new Promise(resolve => ui.w.requestAnimationFrame(() => ui.w.requestAnimationFrame(resolve)));
    return ui;
}
async function resume(slot) {
    ensure((await fetch('/resume/' + slot)).status === 204, 'initial');
}
export async function welcome(frame) {
    const ui = await hold(frame, 0);
    try {
        ui.choose(sample);
        ensure(ui.get('File').files.length === 1, 'initial');
    } finally { await resume(0); }
    await ui.done();
    ensure(!ui.get('File').files.length && ui.val('Input') === sample, 'selection');
}
export async function basic(frame) {
    const ui = view(frame);
    try {
        await waitFor(async () => (await fetch('/waiting/1')).status === 204, 'startup-timeout');
        ensure(ui.get(toJson ? 'Output' : 'Input').getClientRects().length, 'controls');
        ui.click('ClearBtn');
        ui.write(sample.replace('Bonn', 'Osaka'));
        await ui.done('Osaka');
        ui.select('Delimiter', toJson ? ',' : ';');
        await ui.done('Osaka');
        ui.choose(sample);
        await ui.done();
    } finally { await resume(1); }
    await waitFor(ui.loaded, 'load-timeout');
    ensure(ui.val('Input') === sample);
}
export async function order(frame) {
    for (const slot of [2, 3]) {
        const ui = await hold(frame, slot);
        const text = slot === 2 ? sample.replace('Bonn', 'Cork') : '';
        try {
            ui.choose(sample);
            ui.write('x');
            ui.write(text);
            ensure(!ui.get('File').files.length, 'selection');
        } finally { await resume(slot); }
        await waitFor(ui.loaded, 'load-timeout');
        if (text) await ui.done('Cork');
        else ensure(ui.get('DownloadBtn').disabled && !ui.rows().length, 'reset');
        ensure(ui.val('Input') === text);
    }
}
export async function boot(frame) {
    const ui = await hold(frame, 4);
    try {
        const buttons = [...ui.get('Workbench').querySelectorAll('button')].filter(button => button.getClientRects().length);
        ensure(buttons.length >= 4 && buttons.every(button => button.disabled), 'initial');
    } finally { await resume(4); }
    await waitFor(ui.loaded, 'load-timeout');
    ui.click('ExampleBtn');
    await ui.done('Ada');
    ui.click('ClearBtn');
    ensure(!ui.val('Input') && !ui.val('Output'), 'reset');

    const pending = await hold(frame, 5);
    try {
        await waitFor(() => !pending.get('ExampleBtn').disabled);
        const help = [...pending.d.querySelectorAll('.tool-guide-row .tool-accordion-toggle')];
        ensure(help.length === 2, 'controls');
        for (const action of help) {
            action.click();
            ensure(!action.closest('.tool-guide-row').querySelector('details:not([open])'), 'controls');
        }
        pending.choose(sample);
        await pending.done();
    } finally { await resume(5); }
    await waitFor(pending.loaded, 'load-timeout');
    const { strings } = await fetch(pages[0].delays[5]).then(r => r.json());
    const expected = strings.TOOL_CJ_STATUS.replace('{0}', toJson ? 1 : 2).replace('{1}', toJson ? 3 : 2);
    await waitFor(() => pending.get('Status').textContent === expected, 'labels');
    const toggle = pending.d.querySelector('.tool-guide .tool-accordion-toggle');
    ensure(toggle.title === strings.PRICING_FAQ_COLLAPSE_ALL && toggle.getAttribute('aria-label') === toggle.title, 'labels');
    ensure(!pending.w.performance.getEntriesByType('resource').some(r =>
        /^\/strings\/translated\/(en|es)\.json$/.test(new URL(r.name).pathname)), 'labels');
    for (const action of pending.d.querySelectorAll('.tool-guide-row .tool-accordion-toggle')) {
        ensure(action.title === strings.PRICING_FAQ_COLLAPSE_ALL && action.getAttribute('aria-label') === action.title &&
            !action.closest('.tool-guide-row').querySelector('details:not([open])'), 'labels');
    }
}
