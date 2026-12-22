import { ensure, waitFor, view } from './controls.js';
import { pages } from './plan.js';

async function hold(frame, slot) {
    localStorage.removeItem('phcode-language');
    frame.width = 390;
    frame.height = 840;
    frame.src = pages[0].path;
    await waitFor(async () => (await fetch('/waiting/' + slot)).status === 204, 'startup-timeout');
    await waitFor(() => {
        const d = frame.contentDocument;
        return d?.readyState === 'interactive' && d.getElementById('jsonFile') &&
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
        ui.set('jsonInput', '0');
        ui.choose('{"pears":3}');
        ensure(ui.get('jsonFile').files.length === 1, 'initial');
    } finally { await resume(0); }
    await ui.done('{\n  "pears": 3\n}');
    ensure(!ui.get('jsonFile').files.length && ui.value('jsonInput') === '{"pears":3}', 'selection');
}

export async function basic(frame) {
    const ui = view(frame);
    try {
        await waitFor(async () => (await fetch('/waiting/1')).status === 204, 'startup-timeout');
        ensure(ui.get('jsonInput').getClientRects().length && ui.get('jsonOutput').getClientRects().length, 'controls');
        ui.set('jsonInput', '[ "berry pie", 8 ]');
        ui.hit('minifyBtn');
        await ui.done('["berry pie",8]');
        ui.hit('clearBtn');
        ui.choose('{"pears":3}');
        await ui.done('{\n  "pears": 3\n}');
    } finally { await resume(1); }
    await waitFor(ui.loaded, 'load-timeout');
    ensure(ui.value('jsonInput') === '{"pears":3}');
}

export async function order(frame) {
    for (const slot of [2, 3]) {
        const ui = await hold(frame, slot);
        const text = slot === 2 ? '[0,]' : '';
        try {
            ui.choose('{"pears":3}');
            ui.set('jsonInput', '2');
            ui.set('jsonInput', text);
            ui.set('jsonIndent', 'tab');
            ensure(!ui.get('jsonFile').files.length, 'selection');
        } finally { await resume(slot); }
        await waitFor(ui.loaded, 'load-timeout');
        ensure(ui.value('jsonInput') === text && !ui.value('jsonOutput') && ui.value('jsonIndent') === 'tab');
    }
}

export async function boot(frame) {
    const ui = await hold(frame, 4);
    try {
        const buttons = [...ui.d.querySelectorAll('#jsonWorkbench button')].filter(button => button.getClientRects().length);
        ensure(buttons.length >= 8 && buttons.every(button => button.disabled), 'initial');
    } finally { await resume(4); }
    await waitFor(ui.loaded, 'load-timeout');
    ui.hit('jsonExampleBtn');
    await waitFor(() => ui.value('jsonOutput').includes('9007199254740993'));
    ui.hit('clearBtn');
    ensure(!ui.value('jsonInput') && !ui.value('jsonOutput'), 'reset');

    // Begin with a prerendered page before its small dictionary arrives.
    const spanish = pages.find(item => item.lang === 'es');
    frame.src = spanish.path;
    await waitFor(async () => (await fetch('/waiting/5')).status === 204, 'startup-timeout');
    const pending = view(frame);
    try {
        await waitFor(() => pending.get('jsonWorkbench').hasAttribute('aria-busy'));
        const help = [...pending.d.querySelectorAll('.tool-guide-row .tool-accordion-toggle')];
        ensure(help.length === 2, 'controls');
        for (const action of help) {
            action.click();
            ensure(!action.closest('.tool-guide-row').querySelector('details:not([open])'), 'controls');
        }
        pending.choose('[7]');
        await pending.done('[\n  7\n]');
    } finally { await resume(5); }
    await waitFor(pending.loaded, 'load-timeout');
    const language = await fetch(pages[0].delays[5]).then(r => r.json());
    ensure(pending.get('jsonStatus').textContent === language.strings.TOOL_JSON_FORMATTER_VALID, 'labels');
    const resources = pending.w.performance.getEntriesByType('resource');
    ensure(!resources.some(r => /^\/strings\/translated\/(en|es)\.json$/.test(new URL(r.name).pathname)), 'labels');
    for (const action of pending.d.querySelectorAll('.tool-guide-row .tool-accordion-toggle')) {
        ensure(action.title === language.strings.PRICING_FAQ_COLLAPSE_ALL && action.getAttribute('aria-label') === action.title &&
            !action.closest('.tool-guide-row').querySelector('details:not([open])'), 'labels');
    }
}
