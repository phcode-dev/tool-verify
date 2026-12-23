import { pages } from './plan.js';
import { loadState } from './navigation.js';
import { controls, expect, pause, until } from './controls.js';
import { translated } from './locales.js';

async function hold(slot, action) {
    const end = Date.now() + 9000;
    while (true) {
        const response = await fetch('/waiting/' + slot);
        if (response.status === 204) break;
        expect(response.status === 409 && Date.now() < end, 'initial');
        await pause(20);
    }
    try {
        await action();
    } finally {
        expect((await fetch('/resume/' + slot)).status === 204, 'navigation');
    }
}

export async function entry(frame, {action,slot}) {
    localStorage.removeItem('phcode-language');
    const loaded = new Promise(resolve => frame.addEventListener('load',resolve,{once:true}));
    const page = action === 'counts' ? pages[4] : pages[0];
    const before = frame.contentDocument;
    frame.width = 390;
    frame.height = 760;
    frame.src = page.path;
    let ui;
    await hold(slot,async () => {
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
    expect(loadState(ui.doc, before, page.path, '#findBreak:enabled') === 'ready', 'controls');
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
