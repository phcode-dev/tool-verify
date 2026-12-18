import { expect, matchesBytes, pause, publicSample, until } from './controls.js';
import { changeLanguage, geometry, help, openPage, refused, untouched, widths } from './locales.js';
import { pages } from './plan.js';

async function sample(ui) {
    ui.sample.click();
    ui.result(publicSample.input, publicSample.up);
    ui.toggle();
    ui.result(publicSample.input, publicSample.down, 'desc');
    ui.clear.click();
    ui.empty('desc');
    expect(ui.doc.activeElement === ui.input, 'selection');
    ui.sample.click();
    await ui.both(publicSample.down);
}

async function instructions(ui) {
    help(ui);
    for (const lines of [
        ['Apple', 'Peach', 'Pear'],
        ['File 1', 'File 2', 'File 10'],
        ['1', '2', '10'],
        ['Hopper, Grace', 'Lovelace, Ada']
    ]) {
        const raw = [...lines].reverse().join('\n');
        ui.edit(raw);
        ui.result(raw, lines.join('\n'));
        ui.toggle();
        ui.result(raw, raw, 'desc');
        ui.toggle();
    }
}

async function translations(ui) {
    const frame = ui.win.frameElement;
    const seen = new Set();
    for (const page of pages) {
        const current = page.lang === 'en' ? ui : await openPage(frame, page);
        current.sample.click();
        current.result(publicSample.input, publicSample.up);
        await current.both(publicSample.up);
        seen.add(page.lang);
    }
    const current = await openPage(frame, pages[0]);
    const codes = [...current.doc.querySelectorAll('button.language-option[data-lang]')]
        .map(button => button.dataset.lang);
    expect(new Set(codes).size === 37, 'language-menu');
    current.edit('10\n2');
    for (const code of new Set(codes)) {
        if (seen.has(code)) continue;
        await changeLanguage(current, code);
        current.result('10\n2', '2\n10');
        seen.add(code);
    }
    expect(seen.size === 37, 'translation');
}

function spelling(ui) {
    const text = 'Zebra\nÉlan\nElan\nE\u0301lan\nAnt\nÉlan\nElan';
    ui.edit(text);
    ui.result(text, 'Ant\nElan\nElan\nÉlan\nE\u0301lan\nÉlan\nZebra');
    ui.toggle();
    ui.result(text, 'Zebra\nÉlan\nE\u0301lan\nÉlan\nElan\nElan\nAnt', 'desc');
}

function equalKeys(ui) {
    const keys = ['unit 02', 'Unit 2', 'UNIT 002'];
    for (const first of keys) {
        const [a, b] = keys.filter(k => k !== first);
        for (const order of [[a, b], [b, a]]) {
            const cluster = [first, ...order].join('\n');
            const input = cluster + '\nA\nZ';
            ui.edit(input);
            ui.result(input, 'A\n' + cluster + '\nZ');
            ui.toggle();
            ui.result(input, 'Z\n' + cluster + '\nA', 'desc');
            ui.toggle();
        }
    }
}

async function bytes(ui) {
    ui.edit('Box 8 🍐\nBox 1 café\n\n');
    await ui.both('Box 1 café\nBox 8 🍐');
    ui.toggle();
    await ui.both('Box 8 🍐\nBox 1 café');
    ui.edit('\t\n \n');
    ui.result('\t\n \n', '', 'desc');
}

async function events(ui) {
    const capture = () => Array.from(ui.win.dataLayer || []).filter(
        row => row[0] === 'event' && ['tool_engaged', 'tool_success'].includes(row[1]));
    ui.sample.click();
    await ui.both(publicSample.up);
    expect(!capture().length, 'events');
    await ui.read('Reef73.txt', 'Island624', 'Island624');
    ui.edit('Island624\nBay');
    for (let i = 0; i < 2; i++) await ui.both('Bay\nIsland624', 'Reef73_sorted.txt');
    const rows = capture();
    expect(rows.length === 3 && rows[0][1] === 'tool_engaged' && rows[0][2].input_mode === 'file', 'events');
    expect(['copy', 'download'].every((action, i) => rows[i + 1][1] === 'tool_success' &&
        rows[i + 1][2].action === action && rows[i + 1][2].input_mode === 'text'), 'events');
    expect(!/Island624|Reef73/.test(JSON.stringify(ui.win.dataLayer)), 'events');
}

async function select(ui) {
    ui.pick();
    ui.empty();
    await ui.read('north.txt', '\ufeffMétéo\r\nFjord\r\n', 'Météo\nFjord\n');
    ui.result('Météo\nFjord\n', 'Fjord\nMétéo');
    ui.pick();
    await ui.both('Fjord\nMétéo', 'north_sorted.txt');
    await ui.read('north.txt', 'C\nA', 'C\nA');
    ui.result('C\nA', 'A\nC');
}

async function limits(ui) {
    const block = 'Δ'.repeat(1023) + 'a\n';
    const max = block.repeat(512);
    expect(new TextEncoder().encode(max).length === 1048576, 'bounds');
    const output = max.slice(0, -1);
    await ui.read('Short.txt', output, output);
    ui.result(output, output);
    await ui.read('Edge.txt', max, max);
    ui.result(max, output);
    await ui.saved(output, 'Edge_sorted.txt');
    for (const [bad, message] of [
        [max + '0', ui.words.ALPHA_FILE_SIZE],
        ['North\0Bay', ui.words.ALPHA_FILE_ERROR],
        [new Uint8Array([0xf0, 0x80, 0x20]), ui.words.ALPHA_FILE_ERROR]
    ]) {
        await ui.read('other.txt', bad, max, message);
        ui.result(max, output);
    }
    await ui.saved(output, 'Edge_sorted.txt');
    await ui.read('Try.txt', 'C\nA', 'C\nA');
    await ui.both('A\nC', 'Try_sorted.txt');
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
    expect(attempts === 1 && ui.copy.disabled && ui.download.disabled, 'initial');
    return async fail => {
        proto.arrayBuffer = original;
        await release(fail);
        await pause(0);
        expect(attempts === 1, 'recovery');
    };
}

async function delay(ui) {
    for (const action of ['edit', 'clear', 'sample', 'replace', 'cancel']) {
        ui.edit('Q');
        const finish = delayRead(ui);
        let input, result;
        switch (action) {
        case 'edit': ui.edit('D\nA'); input = 'D\nA'; result = 'A\nD'; break;
        case 'clear': ui.clear.click(); input = result = ''; break;
        case 'sample': ui.sample.click(); input = publicSample.input; result = publicSample.up; break;
        case 'replace': await ui.read('Early.txt', 'B\nA', 'B\nA'); input = 'B\nA'; result = 'A\nB'; break;
        case 'cancel': ui.pick(); input = result = 'Q'; break;
        }
        await finish(action === 'clear');
        ui.result(input, result);
        expect(!ui.status(), 'recovery');
    }
}

async function names(ui) {
    await ui.read('Ports.v4.TXT', 'Z\nG', 'Z\nG');
    ui.edit('T\nA');
    await ui.saved('A\nT', 'Ports.v4_sorted.txt');
    ui.toggle();
    await ui.saved('T\nA', 'Ports.v4_sorted.txt');
    await ui.read('Bays', 'A\nC', 'A\nC');
    await ui.saved('C\nA', 'Bays_sorted.txt');
    ui.clear.click();
    ui.edit('New');
    await ui.saved('New');
}

async function languages(ui) {
    const source = 'Åke\nZelda';
    await ui.read('North.txt', source, source);
    ui.result(source, source);
    await changeLanguage(ui, 'sv');
    ui.result(source, 'Zelda\nÅke');
    await ui.both('Zelda\nÅke', 'North_sorted.txt');
    await changeLanguage(ui, 'en');
    ui.result(source, source);
    expect(!ui.status(), 'reset');
    ui.clear.click();
    await untouched(ui);
}

async function direction(ui) {
    ui.toggle();
    await changeLanguage(ui, 'es');
    ui.empty('desc');
    await changeLanguage(ui, 'ml');
    ui.empty('desc');
    ui.edit('2\n8');
    ui.result('2\n8', '8\n2', 'desc');
}

async function targets(ui) {
    ui.win.frameElement.width = 320;
    await until(() => ui.win.innerWidth === 320, 'layout');
    await ui.doc.fonts.ready;
    geometry(ui);
    ui.sample.click();
    geometry(ui);
    ui.toggle();
    await ui.both(publicSample.down);
    ui.clear.click();
    ui.empty('desc');
}

function lengths(ui) {
    for (const n of [1, 251, 252, 253, 254, 255, 256, 257, 508, 512, 1024, 4096]) {
        const lower = '9'.repeat(n), upper = '1' + '0'.repeat(n);
        const group = ['L' + lower + 'X2', 'L' + '٩'.repeat(n) + 'X02', 'L' + lower + 'X20'];
        const first = 'L' + upper + 'X1';
        const input = [first, group[2], group[0], group[1]].join('\n');
        ui.edit(input);
        ui.result(input, [...group, first].join('\n'));
        ui.toggle();
        ui.result(input, [first, group[2], group[0], group[1]].join('\n'), 'desc');
        ui.toggle();
    }
}

async function replace(ui) {
    await ui.read('Old.txt', 'P', 'P');
    ui.edit('');
    ui.edit('Q');
    await ui.saved('Q');
    await ui.read('New.txt', 'S', 'S');
    await ui.read('Blank.txt', '', '');
    ui.empty();
    ui.edit('T');
    await ui.saved('T');
}

async function recovery(ui) {
    await ui.read('Ferry.txt', 'B\nA', 'B\nA');
    await refused(ui, 'A\nB');
    ui.result('B\nA', 'A\nB');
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
    ui.result(text, 'Dock\n' + content + '\n' + content);
    await ui.both('Dock\n' + content + '\n' + content, title + '_sorted.txt');
    ui.masks();
    ui.edit(content + '\n' + content);
    await ui.both(content + '\n' + content, title + '_sorted.txt');
    expect(!resources().some(contains) && !violations.length, 'events');
    expect(!contains(JSON.stringify([win.dataLayer, win.localStorage, win.sessionStorage])), 'events');
    expect(!matchesBytes(new TextEncoder().encode('Dock\n' + content), content + '\nDock'), 'sync');
}

export const journeys = { sample, instructions, translations, spelling, equalKeys, bytes, events, local,
    select, limits, delay, names, widths, languages, direction, targets, lengths, replace, recovery };
