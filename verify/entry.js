import { pages } from './plan.js';
import { loadState } from './navigation.js';
import { controls, expect, pause, until } from './controls.js';
import { translated } from './locales.js';

// The case deadline also covers cold navigation. Poll until the server
// confirms the exact request, or stop when the case ends.
async function hold(slot, signal, observed, action) {
    while (true) {
        const response = await fetch('/waiting/' + slot, { signal });
        observed();
        if (response.status === 204) break;
        expect(response.status === 409, 'navigation');
        await pause(50);
    }
    try {
        await action();
    } finally {
        expect((await fetch('/resume/' + slot)).status === 204, 'navigation');
    }
}

export async function entry(frame, {action,slot}, signal, timing) {
    localStorage.removeItem('phcode-language');
    const loaded = new Promise(resolve => frame.addEventListener('load',resolve,{once:true}));
    const page = action === 'counts' ? pages[4] : pages[0];
    const before = frame.contentDocument;
    const start = performance.now();
    let last = start;
    function observed() {
        const now = performance.now();
        timing.ms = Math.round(now - start);
        timing.gap = Math.max(timing.gap || 0, Math.round(now - last));
        timing.state = loadState(frame.contentDocument, before, page.path, '#findBreak:enabled');
        last = now;
    }
    frame.width = 390;
    frame.height = 760;
    frame.src = page.path;
    let ui;
    await hold(slot,signal,observed,async () => {
        await until(() => frame.contentDocument !== before &&
            frame.contentDocument?.getElementById('replaceOutput') &&
            Array.from(frame.contentDocument.querySelectorAll('link[rel=stylesheet]')).every(link => link.sheet), 'navigation');
        ui = controls(frame);
        if (action === 'counts') {
            await until(() => !ui.get('replaceExample').disabled, 'controls');
            ui.pick(new Uint8Array([0xff]));
            await until(() => ui.status().includes('UTF-8'),'recovery');
            ui.edit(ui.source,'lake lake');
            ui.terms('lake','sea');
            expect(ui.output.value === 'sea sea', 'preview');
        } else {
            expect(ui.get('replaceExample').disabled && ui.copy.disabled && ui.download.disabled,'controls');
            ui.pick('harbor,bay');
            expect(ui.file.files.length === 1,'selection');
            if (action === 'typing') {
                ui.edit(ui.source,'lake,bay');
                ui.terms('lake','sea');
                expect(!ui.file.files.length,'selection');
            }
        }
    });
    await loaded;
    expect(frame.contentDocument === ui.doc, 'navigation');
    observed();
    expect(timing.state === 'ready', 'controls');
    await translated(ui,page.lang);
    if (action === 'counts') {
        expect(ui.count.textContent === ui.words.FIND_COUNT.replace('{0}','2').replace('{1}','2'),'translation');
        const requests = ui.win.performance.getEntriesByType('resource');
        expect(!requests.some(r => /^\/strings\/translated\/(?!languages\.json)[a-z-]+\.json$/i.test(new URL(r.name).pathname)), 'events');
        return ui.both('sea sea');
    }
    if (action === 'picker') {
        await until(() => ui.source.value === 'harbor,bay' && !ui.file.files.length, 'selection');
        ui.terms(',', ' / ');
        expect(ui.output.value === 'harbor / bay', 'preview');
        return ui.both('harbor / bay','tide.log_replaced.txt');
    }
    expect(ui.source.value === 'lake,bay' && ui.output.value === 'sea,bay', 'preview');
    await ui.both('sea,bay');
}
