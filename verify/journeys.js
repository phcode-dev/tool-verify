import { ensure, waitFor, pause, sample, suffix, view } from './controls.js';
import { toJson, pages } from './plan.js';

async function begin(ui) {
    ui.choose(sample);
    await ui.done();
}
function switchMode(ui, change) {
    if (toJson) ui.d.querySelector('label[for=cjRebuild]').click();
    else ui.select('RowPath', change ? '' : 'stops');
}
async function save(ui, base = 'harbor.log') {
    const { URL, HTMLAnchorElement } = ui.w;
    const create = URL.createObjectURL, click = HTMLAnchorElement.prototype.click;
    let blob, link;
    try {
        URL.createObjectURL = file => { blob = file; return create.call(URL, file); };
        HTMLAnchorElement.prototype.click = function() { link = this; };
        ui.click('DownloadBtn');
        await waitFor(() => link && blob, 'events');
        ensure(link.download === base + suffix && link.href.startsWith('blob:'), 'selection');
        return await blob.text();
    } finally {
        URL.createObjectURL = create;
        HTMLAnchorElement.prototype.click = click;
    }
}
function pending(ui) {
    const transfer = new ui.w.DataTransfer();
    const file = new ui.w.File([sample.replace('Bonn','Porto')], 'next.txt');
    transfer.items.add(file);
    const input = ui.get('File');
    input.files = transfer.files;
    const picked = input.files[0];
    const bytes = picked.arrayBuffer();
    let finish;
    const hold = new Promise(resolve => { finish = resolve; });
    picked.arrayBuffer = async () => { await hold; return bytes; };
    input.dispatchEvent(new ui.w.Event('change',{bubbles:true}));
    ensure(ui.get('DownloadBtn').disabled, 'events');
    return async () => {
        finish();
        await bytes;
        await pause(35);
    };
}
const result = ui => JSON.stringify([ui.rows(), ui.val('Output'), ui.val('Delimiter')]);
export const journeys = {
    async 'reverse-choice'(ui) {
        await begin(ui);
        const prior = result(ui);
        switchMode(ui, true);
        ensure(ui.val('Input') === sample && result(ui) !== prior);
        if (toJson) ensure(JSON.parse(ui.val('Output'))[0].home.port === 'Bonn');
        else ensure(ui.rows().length === 2 && ui.rows()[1][1].includes('Metz'));
        switchMode(ui, false);
        ensure(ui.val('Input') === sample && result(ui) === prior && !ui.get('CopyBtn').disabled);
    },
    async 'keep-language'(ui) {
        await begin(ui);
        if (toJson) {
            switchMode(ui, true);
            ui.get('Source').querySelector('summary').click();
        } else ui.select('Delimiter',';');
        const before = result(ui);
        for (const code of ['es','ar','en']) {
            await ui.language(code);
            ensure(ui.w.location.pathname === pages[0].path && ui.val('Input') === sample && result(ui) === before,
                'active-language');
            ensure(ui.get('Status').textContent === ui.get('Table').caption.textContent, 'labels');
            ensure(toJson ? ui.get('Source').open && ui.get('Rebuild').checked : ui.val('RowPath') === 'stops', 'selection');
        }
        ensure((await save(ui)).includes('Bonn'), 'active-language');
    },
    async 'clean-navigation'(ui) {
        const arrival = new Promise(resolve => ui.frame.addEventListener('load', resolve, { once:true }));
        ui.d.querySelector('button.language-option[data-lang=es]').click();
        await arrival;
        const next = view(ui.frame);
        ensure(next.d !== ui.d && next.w.location.pathname === pages[1].path &&
            next.d.documentElement.lang === 'es', 'navigation');
        await waitFor(next.loaded, 'load-timeout');
    },
    async 'form-edges'(ui) {
        ui.choose(sample.replace('Bonn', 'Bonn' + 'm'.repeat(440)));
        await ui.done();
        for (const size of [844,320,390]) {
            ui.frame.width = size;
            ui.frame.height = size === 844 ? 390 : 805;
            await ui.d.fonts.ready;
            await new Promise(r => ui.w.requestAnimationFrame(() => ui.w.requestAnimationFrame(r)));
            ensure(ui.d.documentElement.scrollWidth <= ui.d.documentElement.clientWidth + 1, 'overflow');
            const controls = ui.get('Workbench').querySelectorAll('button,select,.cj-check,summary,#cjOpenBtn');
            for (const node of controls) {
                if (!node.getClientRects().length) continue;
                node.scrollIntoView({block:'center'});
                const b = node.getBoundingClientRect();
                ensure(b.width >= 44 && b.height >= 44, 'bounds');
                const hit = ui.d.elementFromPoint(b.left + b.width / 2, b.bottom - 3);
                ensure(hit && node.contains(hit), 'layer');
            }
        }
        ensure(ui.val('Input').includes('m'.repeat(440)), 'layout');
    },
    async 'import-errors'(ui) {
        await begin(ui);
        const before = await save(ui);
        const cols = Array.from({length:501}, (_, i) => 'item' + i);
        const wide = toJson ? cols.join(',') + '\n' + cols.join(',') : JSON.stringify(Object.fromEntries(cols.map(k => [k,2])));
        for (const invalid of [new Uint8Array([255,129]),new Uint8Array(2097153),[sample,sample],wide,'  ']) {
            ui.choose(invalid, 'drop', 'bad');
            await waitFor(() => ui.get('Error').getClientRects().length && !ui.get('DownloadBtn').disabled, 'recovery');
            ensure(ui.val('Input') === sample && await save(ui) === before, 'recovery');
        }
        ui.choose(sample.replace('Bonn','Lyon'));
        await ui.done('Lyon');
    },
    async 'delayed-import'(ui) {
        await begin(ui);
        for (const action of ['clear','replace','type']) {
            const complete = pending(ui);
            if (action === 'clear') ui.click('ClearBtn');
            if (action === 'replace') ui.choose(sample);
            if (action === 'type') ui.write(sample.replace('Bonn','Jena'));
            await complete();
            if (action === 'clear') ensure(!ui.val('Input') && ui.get('CopyBtn').disabled, 'reset');
            else {
                await ui.done(action === 'type' ? 'Jena' : 'Bonn');
                ensure(!ui.val('Input').includes('Porto'), 'selection');
            }
        }
    },
    async 'select-format'(ui) {
        await begin(ui);
        const complete = pending(ui);
        ui.select('Delimiter',';');
        await complete();
        await ui.done('Porto');
        ensure(ui.val('Delimiter') === ';', 'selection');
        const file = await save(ui, 'next');
        ensure(toJson ? JSON.parse(file)[0]['code,home.port,pieces'] === '091,Porto,8' : file.includes('091;Porto'));
    },
    async 'start-over'(ui) {
        await begin(ui);
        ui.click('ClearBtn');
        ensure(ui.get('DownloadBtn').disabled && !ui.rows().length && !ui.val('Input'), 'reset');
        ui.click('ExampleBtn');
        await ui.done('Ada');
        ensure((await save(ui,'data')).includes('Ada'), 'reset');
    },
    async 'repair'(ui) {
        await begin(ui);
        ui.write(toJson ? 'key\n"unfinished' : '{"port":}');
        ensure(ui.get('DownloadBtn').disabled && ui.get('CopyBtn').disabled, 'recovery');
        await waitFor(() => ui.get('Error').getClientRects().length, 'recovery');
        ensure(!ui.rows().length, 'preview');
        ui.write(sample.replace('Bonn','Nice'));
        await ui.done('Nice');
    },
    async 'copy-declined'(ui) {
        await begin(ui);
        Object.defineProperty(ui.w.navigator, 'clipboard', { value:{ writeText:async () => { throw Error(); } } });
        ui.d.execCommand = () => false;
        ui.click('CopyBtn');
        await waitFor(() => ui.d.querySelector('.visible[data-i18n=JSON_TREE_COPY_ERROR]'), 'copy');
        const out = ui.get('Output');
        if (toJson) ensure(ui.get('OutputCode').getClientRects().length && JSON.parse(out.value)[0].code === '091', 'copy');
        else ensure(out.getClientRects().length && out.selectionStart === 0 && out.selectionEnd === out.value.length &&
            out.value === 'code,port\n091,Bonn\n091,Metz', 'copy');
        ui.click('ClearBtn');
        ensure(!ui.val('Output'), 'reset');
    },
    async 'data-boundary'(ui) {
        const value = 'Bay-1426375', stem = 'shipyard-581318';
        ui.choose(sample.replace('Bonn', value),'choose',stem);
        await ui.done(value);
        ensure((await save(ui,stem)).includes(value), 'selection');
        const logs = JSON.stringify([ui.w.location.href,ui.w.dataLayer,ui.w.performance.getEntriesByType('resource').map(r => r.name)]);
        ensure(!logs.includes(value) && !logs.includes(stem), 'events');
    },
    async 'distinct-columns'(ui) {
        ui.choose(toJson ? 'bay,bay,bay__2\nA,B,C' : '{"bay":"A","bay__2":"C","bins":[{"bay":"B"}]}');
        await ui.done('C');
        const file = await save(ui);
        if (toJson) {
            const [r] = JSON.parse(file);
            ensure(r.bay === 'A' && r.bay__2 === 'C' && r.bay__3 === 'B', 'preview');
        } else ensure(file === 'bay,bay__2,bay__3\r\nA,C,B', 'preview');
    },
    async 'preserve-arrays'(ui) {
        if (toJson) {
            ui.choose('town,loads\n"Bonn ""West""","[4,3]"');
            await ui.done();
            ui.d.querySelector('label[for=cjParseTypes]').click();
            const [line] = JSON.parse(await save(ui));
            ensure(line.town === 'Bonn "West"' && JSON.stringify(line.loads) === '[4,3]', 'preview');
            ui.choose('town,town.zip\nBonn,199');
            await ui.done('199');
            switchMode(ui, true);
            ensure(ui.get('DownloadBtn').disabled && ui.get('Error').getClientRects().length, 'recovery');
            switchMode(ui, false);
            await ui.done();
        } else {
            ui.choose('[{"places":[{"town":"Bonn"}]},{"places":[2,3]}]');
            await ui.done();
            ensure(ui.rows()[1][0] === '[{"town":"Bonn"}]' && ui.rows()[2][0] === '2|3', 'preview');
            ui.choose('{"unit.cargo":[{"n":67},{"n":68}]}');
            await ui.done('68');
            ensure(await save(ui) === 'n\r\n67\r\n68', 'preview');
        }
    },
    async 'save-as'(ui) {
        await begin(ui);
        if (toJson) ui.d.querySelector('label[for=cjParseTypes]').click();
        else ui.select('Delimiter',';');
        const text = await save(ui);
        ensure(toJson ? JSON.parse(text)[0].pieces === 8 : text === 'code;port\r\n091;Bonn\r\n091;Metz', 'selection');
    },
    async 'preview-boundary'(ui) {
        const list = Array.from({length:1001},(_, i) => 'boat' + i);
        const data = list.map(name => ({name}));
        ui.choose(toJson ? 'name\n' + list.join('\n') : JSON.stringify(data));
        await ui.done('boat999');
        ensure(ui.get('Table').tBodies[0].rows.length === 1000, 'preview');
        const text = await save(ui);
        ensure(toJson ? JSON.stringify(JSON.parse(text)) === JSON.stringify(data) :
            text === 'name\r\n' + list.join('\r\n'), 'preview');
    }
};
