import { expect, matchesBytes, pause, publicSample, until } from './controls.js';
import { changeLanguage, help, refused, untouched, widths } from './locales.js';

async function option(ui) {
    ui.toggle();
    ui.empty(true);
    await changeLanguage(ui, 'es');
    ui.empty(true);
    await changeLanguage(ui, 'ml');
    ui.empty(true);
    ui.edit('Tall\ntall');
    ui.result('Tall\ntall', 'Tall', 1, 1, true);
    await ui.both('Tall');
    ui.clear.click();
    ui.empty(true);
    ui.toggle();
    ui.empty();
    await untouched(ui);
}

async function example(ui) {
    ui.sample.focus({ preventScroll: true });
    expect(ui.doc.activeElement === ui.sample, 'controls');
    ui.sample.click();
    expect(ui.doc.activeElement === ui.option, 'controls');
    ui.result(publicSample.original, publicSample.exact, 5, 2);
    await ui.both(publicSample.exact);
    ui.toggle();
    ui.result(publicSample.original, publicSample.folded, 4, 3, true);
    await ui.both(publicSample.folded);
    ui.toggle();
    ui.result(publicSample.original, publicSample.exact, 5, 2);
    await ui.both(publicSample.exact);
    ui.clear.click();
    ui.empty();
    expect(ui.doc.activeElement === ui.input, 'controls');
}

async function translate(ui) {
    const text = 'Pôle\npôle\nOak\nOak';
    await ui.read('Harbor.TXT', text, text);
    ui.toggle();
    await ui.copied('Pôle\nOak');
    ui.input.focus({ preventScroll: true });
    ui.input.setSelectionRange(1, 4);
    for (const code of ['ar', 'es']) {
        await changeLanguage(ui, code);
        ui.result(text, 'Pôle\nOak', 2, 2, true);
        expect(ui.input.selectionStart === 1 && ui.input.selectionEnd === 4, 'selection');
        expect(ui.status() === ui.words.TOOLS_COPIED, 'translation');
    }
    await ui.saved('Pôle\nOak', 'Harbor_cleaned.txt');
    await ui.read('binary.txt', 'a\0b', text, ui.words.ALPHA_FILE_ERROR);
    await changeLanguage(ui, 'fr');
    expect(ui.status() === ui.words.ALPHA_FILE_ERROR, 'translation');
    ui.result(text, 'Pôle\nOak', 2, 2, true);
    ui.toggle();
    await ui.both('Pôle\npôle\nOak', 'Harbor_cleaned.txt');
    ui.clear.click();
    ui.empty();
    await untouched(ui);
}

async function recovery(ui) {
    const old = 'Drum\nDrum';
    await ui.read('Cruise.txt', old, old);
    await ui.both('Drum', 'Cruise_cleaned.txt');
    ui.edit('Waltz\nViola\nWaltz');
    const next = 'Waltz\nViola';
    ui.result('Waltz\nViola\nWaltz', next, 2, 1);

    const calls = [];
    const command = ui.doc.execCommand;
    ui.clipboard(null);
    ui.doc.execCommand = verb => {
        const area = ui.doc.querySelector('textarea[aria-hidden="true"]');
        calls.push([verb, area?.value.slice(area.selectionStart, area.selectionEnd), area?.dataset.clarityMask]);
        return true;
    };
    try {
        expect(!ui.win.navigator.clipboard, 'initial');
        ui.copy.click();
        await pause(0);
        expect(calls.length === 1 && calls[0][0] === 'copy' && calls[0][1] === next && calls[0][2] === 'true' &&
            ui.status() === ui.words.TOOLS_COPIED && !ui.doc.querySelector('textarea[aria-hidden="true"]'), 'copy');
    } finally {
        ui.doc.execCommand = command;
        ui.clipboard();
    }

    const create = ui.win.URL.createObjectURL;
    const before = ui.saves.length;
    ui.win.URL.createObjectURL = undefined;
    try {
        expect(!ui.win.URL.createObjectURL, 'initial');
        ui.download.click();
        await pause(0);
        expect(ui.saves.length === before && ui.status() === ui.words.JSON_TREE_DOWNLOAD_ERROR, 'recovery');
        await ui.copied(next);
    } finally {
        ui.win.URL.createObjectURL = create;
    }
    await ui.saved(next, 'Cruise_cleaned.txt');
    await refused(ui, next);
    ui.result('Waltz\nViola\nWaltz', next, 2, 1);
}

async function blanks(ui) {
    for (const [source, retained, kept, removed] of [
        ['\n', '\n', 1, 0],
        ['\n\n\n', '\n', 1, 2],
        ['roof\n\nroof', 'roof\n\n', 2, 1],
        ['\nroof\n\nroof\n', '\nroof\n', 2, 2],
        [' \n\t\n \n\n\t', ' \n\t\n\n', 3, 2],
        ['solo\n', 'solo\n', 1, 0]
    ]) {
        ui.edit(source);
        ui.result(source, retained, kept, removed);
        await ui.both(retained);
        await ui.read('reopen.txt', retained, retained);
        ui.result(retained, retained, kept, 0);
        await ui.saved(retained, 'reopen_cleaned.txt');
        ui.clear.click();
        ui.empty();
    }
}

async function spelling(ui) {
    const exact = 'É\nE\u0301\né\ne\u0301\nİ\ni\u0307\ni\nß\nSS\nΘΟΣ\nθος\nθοσ\n  É\né\t\n🛶';
    const source = exact + '\nİ\n🛶';
    const folded = 'É\nE\u0301\nİ\ni\nß\nSS\nΘΟΣ\nθοσ\n  É\né\t\n🛶';
    ui.edit(source);
    ui.result(source, exact, 15, 2);
    ui.toggle();
    ui.result(source, folded, 11, 6, true);
    await ui.both(folded);
    ui.toggle();
    ui.result(source, exact, 15, 2);
    await ui.both(exact);
}

async function guide(ui) {
    help(ui);
    const groups = ui.doc.querySelectorAll('.tool-guide-row');
    expect(groups[1].textContent.includes('paths_cleaned.txt') && groups[1].textContent.includes('Plum'), 'labels');
    const source = 'Plum\nApple\nPlum\nPear', answer = 'Plum\nApple\nPear';
    ui.edit(source);
    ui.result(source, answer, 3, 1);
    await ui.both(answer);
    const paths = 'files/d\nfiles/b\nfiles/d\nfiles/c';
    await ui.read('paths.txt', paths, paths);
    ui.result(paths, 'files/d\nfiles/b\nfiles/c', 3, 1);
    await ui.both('files/d\nfiles/b\nfiles/c', 'paths_cleaned.txt');
}

async function change(ui) {
    const source = 'Delta\r\nEcho\rDelta\nCoda\r';
    const normalized = 'Delta\nEcho\nDelta\nCoda\n';
    const expected = 'Delta\nEcho\nCoda\n';
    await ui.read('Blue coast.6.TXT', source, normalized);
    ui.result(normalized, expected, 3, 1);
    await ui.both(expected, 'Blue coast.6_cleaned.txt');
    ui.pick();
    ui.result(normalized, expected, 3, 1);
    ui.edit('Piano\nForte\nPiano');
    await ui.saved('Piano\nForte', 'Blue coast.6_cleaned.txt');
    await ui.read('Blue coast.6.TXT', source, normalized);
    await ui.saved(expected, 'Blue coast.6_cleaned.txt');
    await ui.read('Dawn.txt', 'north\nnorth', 'north\nnorth');
    await ui.saved('north', 'Dawn_cleaned.txt');
    ui.clear.click();
    ui.empty();
    ui.edit('west\nwest');
    await ui.saved('west');
    await ui.read('blank.txt', '', '');
    ui.empty();
    ui.edit('south\nsouth');
    await ui.saved('south');
}

async function size(ui) {
    const line = 'λ'.repeat(1023) + 'z';
    const full = (line + '\n').repeat(512);
    const short = full.slice(0, -1);
    expect(new TextEncoder().encode(full).length === 1048576, 'bounds');
    await ui.read('smaller.txt', short, short);
    ui.result(short, line, 1, 511);
    await ui.saved(line, 'smaller_cleaned.txt');
    await ui.read('limit.txt', full, full);
    ui.result(full, line + '\n', 1, 511);
    await ui.saved(line + '\n', 'limit_cleaned.txt');
    for (const [bad, message] of [
        [full + '!', ui.words.ALPHA_FILE_SIZE],
        ['high\0low', ui.words.ALPHA_FILE_ERROR],
        [new Uint8Array([0xc3, 0x28]), ui.words.ALPHA_FILE_ERROR]
    ]) {
        await ui.read('other.txt', bad, full, message);
        ui.result(full, line + '\n', 1, 511);
        await ui.saved(line + '\n', 'limit_cleaned.txt');
    }
    await ui.read('return.txt', '\ufeffHarp\nHarp', 'Harp\nHarp');
    ui.result('Harp\nHarp', 'Harp', 1, 1);
    await ui.both('Harp', 'return_cleaned.txt');
}

function delayRead(ui) {
    const proto = ui.win.File.prototype;
    const original = proto.arrayBuffer;
    let release;
    let attempts = 0;
    proto.arrayBuffer = function () {
        if (this.name !== 'late.txt') return original.call(this);
        attempts++;
        return new Promise((resolve, reject) => {
            release = async fail => fail ? reject(Error('read')) : resolve(await original.call(this));
        });
    };
    ui.pick('late.txt', 'Sleet\nSleet');
    expect(attempts === 1 && ui.status() === ui.words.RDL_READING, 'initial');
    return async fail => {
        proto.arrayBuffer = original;
        await release(fail);
        await pause(0);
        expect(attempts === 1, 'recovery');
    };
}

async function pending(ui) {
    const first = 'Snow\nSnow';
    await ui.read('cloud.txt', first, first);
    await ui.saved('Snow', 'cloud_cleaned.txt');
    let complete = delayRead(ui);
    await complete(true);
    expect(ui.status() === ui.words.ALPHA_FILE_ERROR, 'recovery');
    ui.result(first, 'Snow', 1, 1);
    complete = delayRead(ui);
    ui.edit('Rain\nRain');
    await complete();
    ui.result('Rain\nRain', 'Rain', 1, 1);
    await ui.saved('Rain', 'cloud_cleaned.txt');
    for (const rejected of [false, true]) {
        complete = delayRead(ui);
        const current = rejected ? 'Dew' : 'Hail';
        await ui.read(current + '.txt', current, current);
        await complete(rejected);
        expect(!ui.status(), 'recovery');
        ui.result(current, current, 1, 0);
        await ui.saved(current, current + '_cleaned.txt');
    }
    complete = delayRead(ui);
    ui.clear.click();
    await complete();
    ui.empty();
    ui.edit('Fog\nFog');
    await ui.saved('Fog');
}

async function reset(ui) {
    await ui.read('Hydro.txt', '8\n8', '8\n8');
    ui.toggle();
    ui.clear.click();
    ui.empty(true);
    ui.sample.click();
    ui.result(publicSample.original, publicSample.folded, 4, 3, true);
    await ui.both(publicSample.folded);
    ui.clear.click();
    ui.empty(true);
    ui.edit('Rail\nrail');
    ui.result('Rail\nrail', 'Rail', 1, 1, true);
    ui.toggle();
    ui.result('Rail\nrail', 'Rail\nrail', 2, 0);
    await ui.saved('Rail\nrail');
    ui.edit('');
    ui.empty();
    ui.sample.click();
    ui.result(publicSample.original, publicSample.exact, 5, 2);
}

async function local(ui) {
    const { win } = ui;
    const content = 'SeaGlass472', title = 'Wharf582';
    const contains = value => value.includes(content) || value.includes(title);
    const resources = () => win.performance.getEntriesByType('resource').map(item => item.name);
    const response = await win.fetch('/strings/translated/languages.json?check=SeaGlass472');
    await response.arrayBuffer();
    await pause(0);
    expect(response.ok, 'events');
    await until(() => resources().some(contains), 'events');
    // An earlier request can finish after this control and sort ahead of it.
    // Remove the known probe, then inspect the entire recording, even its first entry.
    win.performance.clearResourceTimings();
    expect(!resources().some(contains), 'events');
    const violations = [];
    win.addEventListener('securitypolicyviolation', e => violations.push(e.blockedURI));
    ui.masks();
    const text = content + '\nDock\n' + content;
    await ui.read(title + '.txt', text, text);
    ui.result(text, content + '\nDock', 2, 1);
    await ui.both(content + '\nDock', title + '_cleaned.txt');
    ui.masks();
    ui.edit(content + '\n' + content);
    await ui.both(content, title + '_cleaned.txt');
    expect(!resources().some(contains) && !violations.length, 'events');
    expect(!contains(JSON.stringify([win.dataLayer, win.localStorage, win.sessionStorage])), 'events');
    expect(!matchesBytes(new TextEncoder().encode('Dock\n' + content), content + '\nDock'), 'sync');
}

export const journeys = { option, widths, example, translate, recovery, blanks, spelling,
    guide, change, size, pending, reset, local };
