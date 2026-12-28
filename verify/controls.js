export const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
export function ensure(valid, code = 'sync') {
    if (!valid) throw Error(code);
}
export async function waitFor(predicate, code = 'action-timeout') {
    const until = performance.now() + 9000;
    while (!await predicate()) {
        ensure(performance.now() < until, code);
        await pause(24);
    }
}
export const sample = '<shelf><item>Ink &amp; paper</item><tag/></shelf>';
export function spaced(n = 2) {
    const pad = ' '.repeat(n);
    return '<shelf>\n' + pad + '<item>Ink &amp; paper</item>\n' + pad + '<tag/>\n</shelf>\n';
}

export function view(frame) {
    const d = frame.contentDocument, w = d.defaultView;
    const get = part => d.getElementById('xml' + part);
    const val = part => get(part).value;
    function click(part) {
        const node = get(part);
        ensure(node && node.getClientRects().length && !node.disabled, 'controls');
        node.click();
    }
    function event(part, name) { get(part).dispatchEvent(new w.Event(name, { bubbles:true })); }
    function indent(n) {
        get('Indent').value = String(n);
        event('Indent', 'change');
    }
    function write(text) {
        get('Input').value = text;
        event('Input','input');
    }
    function paste(text) {
        const field = get('InputCode').querySelector('.cm-content');
        field.focus();
        const e = new w.Event('paste', { bubbles:true, cancelable:true });
        const data = new w.DataTransfer();
        data.setData('text/plain', text);
        Object.defineProperty(e, 'clipboardData', {value:data});
        field.dispatchEvent(e);
        field.blur();
    }
    function choose(body = sample, method = 'choose', name = 'shelf.pack.xml') {
        const input = get('File');
        const bin = new w.DataTransfer();
        bin.items.add(body instanceof w.File ? body : new w.File([body], name, {type:'application/xml'}));
        if (method === 'drop') {
            const transfer = new w.Event('drop', { bubbles:true, cancelable:true });
            Object.defineProperty(transfer, 'dataTransfer', {value:bin});
            d.querySelector('.tool-panel').dispatchEvent(transfer);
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
    async function done(text = spaced()) {
        await waitFor(() => !get('DownloadBtn').disabled && !get('CopyBtn').disabled &&
            val('Output') === text && !get('Error').getClientRects().length);
    }
    const loaded = () => !get('ExampleBtn')?.disabled && get('InputCode')?.querySelector('.cm-content') &&
        get('OutputCode')?.querySelector('.cm-content') && d.querySelector('button.language-option[data-lang=es]');
    async function language(code) {
        const option = d.querySelector('button.language-option[data-lang="' + code + '"]');
        ensure(option, 'language-menu');
        option.click();
        await waitFor(() => d.documentElement.lang === code, 'switch-timeout');
    }
    async function save(name, expected) {
        const urls = new Map();
        const original = w.URL.createObjectURL;
        const proto = w.HTMLAnchorElement.prototype;
        const clickLink = proto.click;
        let link;
        try {
            w.URL.createObjectURL = blob => {
                const url = original.call(w.URL, blob);
                urls.set(url, blob);
                return url;
            };
            proto.click = function() { link = { name:this.download, data:urls.get(this.href) }; };
            click('DownloadBtn');
            await waitFor(() => link, 'events');
            ensure(link.name === name && link.data?.type.startsWith('application/xml'), 'selection');
            const bytes = await link.data.arrayBuffer();
            const text = new TextDecoder('utf-8', {fatal:true}).decode(bytes);
            ensure(text === expected && text.length, 'preview');
            return text;
        } finally {
            proto.click = clickLink;
            w.URL.createObjectURL = original;
        }
    }
    return {frame,d,w,get,val,click,indent,write,paste,choose,done,loaded,language,save};
}

export async function convert(ui, item) {
    ui.click('ClearBtn');
    ensure(!ui.val('Input') && ui.get('DownloadBtn').disabled, 'reset');
    ui.indent(item.columns);
    const pasted = item.entry === 'paste';
    if (pasted) ui.paste(sample);
    else ui.choose(sample, item.entry);
    const formatted = spaced(item.columns);
    await ui.done(formatted);
    ensure(ui.val('Input') === sample, 'selection');
    const expand = item.style === 'expand';
    ui.click(expand ? 'FormatBtn' : 'MinifyBtn');
    const expected = expand ? formatted : sample + '\n';
    await ui.done(expected);
    const saved = await ui.save((pasted ? '' : 'shelf.pack_') + (expand ? 'formatted' : 'minified') + '.xml', expected);
    const doc = new DOMParser().parseFromString(saved, 'application/xml');
    ensure(doc.querySelector('shelf > item')?.textContent === 'Ink & paper' && doc.querySelector('shelf > tag'), 'preview');
}
