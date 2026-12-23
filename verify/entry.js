import { pages } from './plan.js';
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

function blocked(ui) {
    expect(ui.sample.disabled && ui.copy.disabled && ui.download.disabled && !ui.input.disabled &&
        !ui.option.disabled && !ui.file.disabled, 'controls');
}

export async function entry(frame, { start, slot }) {
    localStorage.removeItem('phcode-language');
    const previous = frame.contentDocument;
    const page = pages[start === 'menu' ? 1 : 0];
    frame.width = 390;
    frame.height = 844;
    const loaded = new Promise(resolve => frame.addEventListener('load', resolve, { once: true }));
    frame.src = page.path;
    let ui;
    const source = 'Pier 11\nPier 2', ordered = 'Pier 2\nPier 11';
    if (start === 'menu') await hold(1, async () => {
        await until(() => frame.contentDocument !== previous && frame.contentDocument?.readyState === 'interactive' &&
            frame.contentDocument?.getElementById('sortInput'), 'initial');
        const sample = frame.contentDocument.getElementById('sortExample');
        expect(sample.disabled, 'controls');
    });
    await hold(slot, async () => {
        await until(() => frame.contentDocument !== previous &&
            frame.contentDocument?.readyState !== 'loading' && frame.contentDocument?.getElementById('sortInput'), 'initial');
        ui = controls(frame);
        ui.masks();
        if (start === 'menu') {
            await until(() => !ui.sample.disabled, 'initial');
            ui.edit(source);
            const label = ui.doc.querySelector('[data-i18n="ALPHA_COPIED"]').textContent;
            ui.copy.click();
            await until(() => ui.status() === label && ui.writes[0] === ordered, 'copy');
            const link = ui.doc.querySelector('a.language-option[hreflang="fr"]');
            expect(link?.pathname === pages[4].path, 'navigation');
            link.click();
            return;
        }
        expect(ui.doc.readyState === 'interactive', 'initial');
        blocked(ui);
        ui.file.focus({ preventScroll: true });
        expect(ui.doc.activeElement === ui.file, 'controls');
        ui.pick('South.TXT', source);
        expect(ui.file.files.length === 1 && !ui.input.value, 'initial');
        if (start === 'typing') {
            ui.edit('Loft\nTower');
            ui.toggle();
            expect(!ui.file.files.length && ui.option.value === 'desc' && !ui.output.value, 'initial');
        }
        blocked(ui);
    });
    await loaded;
    expect(frame.contentDocument === ui.doc, 'navigation');
    await translated(ui, start === 'menu' ? 'fr' : page.lang);
    if (start === 'menu') {
        ui.result(source, ordered);
        expect(ui.status() === ui.words.ALPHA_COPIED, 'translation');
        await ui.saved(ordered);
        ui.edit('Gull');
        expect(ui.status() === '', 'reset');
    } else if (start === 'picker') {
        await until(() => ui.input.value === source, 'initial');
        ui.result(source, ordered);
        await ui.saved(ordered, 'South_sorted.txt');
        await ui.read('New.txt', 'Q\nK', 'Q\nK');
        await ui.saved('K\nQ', 'New_sorted.txt');
    } else {
        ui.result('Loft\nTower', 'Tower\nLoft', 'desc');
        await ui.both('Tower\nLoft');
    }
}
