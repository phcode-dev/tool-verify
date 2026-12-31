export const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
export function ensure(valid, code = 'sync') {
    if (!valid) throw Error(code);
}
export async function waitFor(predicate, code = 'action-timeout') {
    const until = performance.now() + 10500;
    while (!await predicate()) {
        ensure(performance.now() < until, code);
        await pause(24);
    }
}

import { toJson } from './plan.js';
export const sample = toJson ? 'code,home.port,pieces\n091,Bonn,8' : '{"code":"091","stops":[{"port":"Bonn"},{"port":"Metz"}]}';
export const suffix = toJson ? '.json' : '.csv';
export function view(frame) {
    const d = frame.contentDocument, w = d.defaultView;
    const get = part => d.getElementById('cj' + part);
    const val = part => get(part).value;
    function click(part) {
        const node = get(part);
        ensure(node && node.getClientRects().length && !node.disabled, 'controls');
        node.click();
    }
    function event(part, name) { get(part).dispatchEvent(new w.Event(name, { bubbles:true })); }
    function select(part, choice) {
        get(part).value = choice;
        ensure(val(part) === choice, 'selection');
        event(part, 'change');
    }
    function write(body) {
        get('Input').value = body;
        event('Input', 'input');
    }
    function choose(text, method = 'choose', stem = 'harbor.log') {
        const input = get('File');
        const bin = new w.DataTransfer();
        for (const chunk of [].concat(text)) {
            bin.items.add(new w.File([chunk], stem + (toJson ? '.csv' : '.json'), { type:'text/plain' }));
        }
        if (method === 'drop') {
            const transfer = new w.Event('drop', { bubbles:true, cancelable:true });
            Object.defineProperty(transfer, 'dataTransfer', { value:bin });
            get('Workbench').dispatchEvent(transfer);
            return;
        }
        let taps = 0;
        const cancel = e => { e.preventDefault(); taps++; };
        input.addEventListener('click', cancel);
        const label = get('OpenBtn');
        const rect = label.getBoundingClientRect();
        ensure(Math.min(rect.width, rect.height) >= 44, 'bounds');
        label.click();
        input.removeEventListener('click', cancel);
        ensure(taps === 1, 'events');
        input.files = bin.files;
        event('File', 'change');
    }
    async function paste(text) {
        if (toJson) {
            get('Source').open = true;
            get('Input').focus();
            write(text);
            get('Input').blur();
        } else {
            const node = get('InputCode').querySelector('.cm-content');
            node.focus();
            const data = new w.DataTransfer();
            data.setData('text/plain', text);
            const action = new w.Event('paste', { bubbles:true, cancelable:true });
            Object.defineProperty(action, 'clipboardData', { value:data });
            node.dispatchEvent(action);
            node.blur();
        }
        await waitFor(() => val('Input') === text, 'selection');
    }
    const rows = () => [...get('Table').rows].map(r => [...r.cells].slice(1).map(n => n.textContent));
    const done = async (keyword = 'Bonn') => {
        await waitFor(() => !get('DownloadBtn').disabled && !get('CopyBtn').disabled && get('Table').textContent.includes(keyword));
        ensure(!get('Error').getClientRects().length, 'recovery');
    };
    const loaded = () => get('ExampleBtn') && !get('ExampleBtn').disabled &&
        d.querySelector('.cj-cm .cm-content') && d.querySelector('button.language-option[data-lang=es]');
    async function language(code) {
        const trigger = d.querySelector('button.language-option[data-lang="' + code + '"]');
        ensure(trigger, 'language-menu');
        trigger.click();
        await waitFor(() => d.documentElement.lang === code, 'switch-timeout');
    }
    return { frame, d, w, get, val, click, select, write, choose, paste, rows, done, loaded, language };
}

export async function convert(ui, item) {
    ui.click('ClearBtn');
    ensure(!ui.val('Input') && ui.get('CopyBtn').disabled, 'reset');
    const sep = { comma:',', semicolon:';', tab:'\t' }[item.delimiter];
    const choice = sep === '\t' ? 'tab' : sep;
    if (!toJson || item.entry === 'paste') ui.select('Delimiter', choice);
    const body = toJson ? sample.replaceAll(',', sep) : sample;
    if (item.entry === 'paste') await ui.paste(body);
    else ui.choose(body, item.entry);
    await ui.done();
    ensure(ui.val('Delimiter') === choice, 'selection');
    if (toJson) {
        const nest = ['deep','objects'].includes(item.style), number = ['deep','numbers'].includes(item.style);
        if (ui.get('Rebuild').checked !== nest) ui.d.querySelector('label[for=cjRebuild]').click();
        if (ui.get('ParseTypes').checked !== number) ui.d.querySelector('label[for=cjParseTypes]').click();
        const [r] = JSON.parse(ui.val('Output'));
        ensure(r.code === '091' && r.pieces === (number ? 8 : '8') &&
            (nest ? r.home.port : r['home.port']) === 'Bonn' && Object.keys(r).length === 3, 'preview');
    } else {
        if (item.style === 'keep') ui.select('RowPath', '');
        const expected = item.style === 'keep'
            ? [['code','stops'],['091','[{"port":"Bonn"},{"port":"Metz"}]']]
            : [['code','port'],['091','Bonn'],['091','Metz']];
        ensure(JSON.stringify(ui.rows()) === JSON.stringify(expected), 'preview');
    }
    ensure(ui.val('Input') === body && !ui.get('CopyBtn').disabled, 'selection');
}
