import { pages } from './plan.js';
import { controls, expect, pause, publicSample, until } from './controls.js';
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

async function initialLinks(ui) {
    await until(() => !ui.sample.disabled, 'initial');
    ui.empty();
    const link = ui.doc.querySelector('a.language-option[hreflang="es"]');
    expect(link && link.pathname === pages[1].path, 'navigation');
    ui.edit('Tide\ntide\nTide');
    ui.toggle();
    ui.result('Tide\ntide\nTide', 'Tide', 1, 2, true);
    link.click();
}

async function lateCounts(ui) {
    await until(() => !ui.sample.disabled, 'initial');
    await ui.doc.fonts.ready;
    const pattern = 'Lignes conservées : {0} · Lignes supprimées : {1}';
    expect(ui.get('linesCountPattern').textContent === pattern, 'translation');
    ui.words = { RDL_COUNTS: pattern };
    ui.empty();
    await ui.read('NotText.txt', new Uint8Array([0xc3, 0x28]), '',
        'Impossible de lire ce fichier en tant que texte brut UTF-8. Essayez un autre fichier ou collez votre liste.');
    ui.edit('');
    ui.empty();
    const top = ui.input.getBoundingClientRect().top + ui.win.scrollY;
    function stationary() {
        expect(Math.abs(ui.input.getBoundingClientRect().top + ui.win.scrollY - top) <= 1, 'alignment');
    }
    ui.sample.click();
    ui.result(publicSample.original, publicSample.exact, 5, 2);
    stationary();
    const many = 'écho\n'.repeat(1001);
    ui.edit(many);
    ui.result(many, 'écho\n', 1, 1000);
    stationary();
    ui.clear.click();
    ui.empty();
    stationary();
}

export async function entry(frame, { start, slot, menu }) {
    localStorage.removeItem('phcode-language');
    const previous = frame.contentDocument;
    const page = start === 'counts' ? pages[4] : pages[0];
    frame.width = start === 'counts' ? 320 : 390;
    frame.height = 844;
    const loaded = new Promise(resolve => frame.addEventListener('load', resolve, { once: true }));
    frame.src = page.path;
    let ui;
    const source = 'Port\nport\nPort\nJetty';
    const filename = 'North pier.TXT';
    await hold(slot, async () => {
        await until(() => frame.contentDocument !== previous &&
            frame.contentDocument?.readyState !== 'loading' && frame.contentDocument?.getElementById('linesInput'), 'initial');
        ui = controls(frame);
        expect(ui.win.location.pathname === page.path, 'navigation');
        if (start === 'counts') return lateCounts(ui);
        expect(ui.doc.readyState === 'interactive', 'initial');
        ui.masks();
        blocked(ui);
        if (start === 'picker') {
            ui.file.focus({ preventScroll: true });
            expect(ui.doc.activeElement === ui.file, 'controls');
            ui.pick(filename, source);
            expect(ui.file.files.length === 1 && !ui.input.value, 'initial');
        } else if (start === 'typing') {
            ui.pick('Previous.txt', 'Old');
            ui.edit(source);
            expect(!ui.file.files.length, 'recovery');
            ui.toggle();
            expect(ui.input.value === source && ui.option.checked && !ui.output.value, 'initial');
        } else expect(start === 'links', 'initial');
        blocked(ui);
    });
    if (start === 'links') await hold(menu, () => initialLinks(ui));
    await loaded;
    expect(frame.contentDocument === ui.doc, 'navigation');
    const code = start === 'links' ? 'es' : page.lang;
    await translated(ui, code);
    if (start === 'links') {
        ui.result('Tide\ntide\nTide', 'Tide', 1, 2, true);
        return ui.both('Tide');
    }
    if (start === 'counts') {
        ui.empty();
        ui.edit('fraise\nfraise');
        ui.result('fraise\nfraise', 'fraise', 1, 1);
        return ui.both('fraise');
    }
    if (start === 'picker') {
        await until(() => ui.input.value === source && !ui.file.files.length, 'initial');
        ui.result(source, 'Port\nport\nJetty', 3, 1);
        await ui.both('Port\nport\nJetty', 'North pier_cleaned.txt');
        ui.pick();
        ui.result(source, 'Port\nport\nJetty', 3, 1);
        ui.edit('later');
        await ui.read(filename, source, source);
        ui.result(source, 'Port\nport\nJetty', 3, 1);
        await ui.saved('Port\nport\nJetty', 'North pier_cleaned.txt');
    } else {
        ui.result(source, 'Port\nJetty', 2, 2, true);
        await ui.both('Port\nJetty');
    }
    ui.clear.click();
    ui.empty(start === 'typing');
    ui.sample.click();
    if (start === 'typing') ui.toggle();
    ui.result(publicSample.original, publicSample.exact, 5, 2);
}
