export const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
export function expect(ok, reason) {
    if (!ok) throw Error(reason);
}
export async function until(ready, reason) {
    const end = Date.now() + 9000;
    while (!ready()) {
        expect(Date.now() < end, reason);
        await pause(20);
    }
}

export const plainName = 'replaced-text.txt';
export function matchesBytes(bytes, text) {
    const expected = new TextEncoder().encode(text);
    return bytes.length === expected.length && expected.every((b, i) => b === bytes[i]);
}

export function controls(frame) {
    const win = frame.contentWindow;
    const doc = win.document;
    const get = name => doc.getElementById(name);
    const [source, find, value, output, exact, once, file, clear, copy, download, count, note] =
        ['replaceSource','findText','replacement','replaceOutput','matchCase','firstOnly','replaceFile',
         'replaceClear','replaceCopy','replaceDownload','replaceCounts','replaceStatus'].map(get);
    const ui = { frame, win, doc, get, source, find, value, output, exact, once, file, clear, copy, download, count, note };
    const status = () => note.textContent.trim();
    const writes = [], saves = [], blobs = new Map();
    function empty() {
        expect(![source,find,value,output].some(el => el.value) && !once.checked && !exact.checked &&
            !get('replaceExample').hidden && clear.hidden && copy.disabled && download.disabled, 'controls');
    }
    function masks() {
        const actions = [...doc.querySelectorAll('.tool-workspace button')];
        expect(actions.length >= 6 && actions.every(el => !el.closest('[data-clarity-mask]')), 'controls');
        expect([source,find,value,output,file,count,note].every(el => el.closest('[data-clarity-mask="true"]')), 'initial');
    }
    function edit(el, text) {
        el.value = text;
        el.dispatchEvent(new win.Event('input',{bubbles:true}));
    }
    function terms(query, next) {
        edit(find, query);
        edit(value, next);
    }
    function enter(text) {
        source.focus({preventScroll:true});
        const data = new win.DataTransfer();
        data.setData('text/plain', text);
        const ev = new win.Event('paste',{bubbles:true,cancelable:true});
        Object.defineProperty(ev,'clipboardData',{value:data});
        // A synthetic event has no native insertion in a textarea.
        if (source.dispatchEvent(ev)) edit(source, text);
        expect(source.value === text,'sync');
    }
    function pick(bytes, name = 'tide.log.txt') {
        const label = get('replaceOpen');
        const rect = label.getBoundingClientRect();
        expect(!file.disabled && rect.height >= 44 && rect.width >= 44, 'controls');
        let opened = 0;
        const observe = e => { opened++; e.preventDefault(); };
        file.addEventListener('click', observe);
        label.click();
        file.removeEventListener('click',observe);
        expect(opened === 1, 'events');
        const data = new win.DataTransfer();
        data.items.add(new win.File([bytes], name, {type:'text/plain'}));
        file.files = data.files;
        file.dispatchEvent(new win.Event('change',{bubbles:true}));
    }
    function drop(parts, target = source) {
        const data = new win.DataTransfer();
        for (const [i, part] of parts.entries()) data.items.add(new win.File([part], 'list.' + i + '.txt', {type:'text/plain'}));
        if (!parts.length) data.setData('text/plain','words');
        const ev = new win.Event('drop',{bubbles:true,cancelable:true});
        Object.defineProperty(ev, 'dataTransfer', {value:data});
        return target.dispatchEvent(ev);
    }
    function clipboard(writer = async text => { writes.push(text); }) {
        Object.defineProperty(win.navigator, 'clipboard', {
            configurable: true, value: writer ? { writeText: writer } : undefined
        });
    }
    clipboard();
    // Intercept just the download dispatch. Preserve the browser's object URL
    // generation and pair the clicked link with its actual Blob before revocation.
    const create = win.URL.createObjectURL.bind(win.URL);
    win.URL.createObjectURL = blob => {
        const url = create(blob);
        blobs.set(url, blob);
        return url;
    };
    const click = win.HTMLAnchorElement.prototype.click;
    win.HTMLAnchorElement.prototype.click = function () {
        if (!this.hasAttribute('download')) return click.call(this);
        saves.push({ name: this.download, blob: blobs.get(this.href) });
        blobs.delete(this.href);
    };
    async function copied(text) {
        const previous = writes.length;
        expect(text && !copy.disabled, 'controls');
        copy.click();
        await pause(0);
        expect(writes.length === previous + 1 && writes[previous] === text &&
            status() === (ui.words?.TOOLS_COPIED ?? 'Copied!'), 'copy');
    }
    async function saved(text, name = plainName) {
        const previous = saves.length;
        expect(!download.disabled, 'controls');
        download.click();
        await pause(0);
        const entry = saves[previous];
        expect(saves.length === previous + 1 && entry.name === name && entry.blob instanceof win.Blob, 'preview');
        expect(matchesBytes(new Uint8Array(await entry.blob.arrayBuffer()), text), 'sync');
        expect(status() === (ui.words?.ALPHA_DOWNLOADED ?? 'Download started.'), 'labels');
    }
    async function both(text, name) {
        await copied(text);
        await saved(text, name);
    }
    return Object.assign(ui, { empty, masks, enter, edit, terms, drop, pick, status, clipboard, saved, copied, both });
}

export async function sweep(ui, {via, exact, once, change}) {
    const source = 'bay Bay bay';
    const name = {file:'tide.log_replaced.txt',drop:'list.0_replaced.txt',paste:plainName}[via];
    if (via === 'paste') ui.enter(source);
    else if (via === 'file') ui.pick(source);
    else expect(!ui.drop([source]),'selection');
    await until(() => ui.source.value === source, 'selection');
    if (once) ui.once.click();
    if (exact) ui.exact.click();
    const token = {symbol:'$1',delete:'',split:'\n'}[change];
    ui.terms('bay',token);
    const expected = once ? [token,'Bay','bay'] : [token,exact ? 'Bay' : token,token];
    expect(ui.output.value === expected.join(' ') && ui.source.value === source, 'preview');
    expect(ui.count.textContent === 'Matches ' + (exact ? 2 : 3) + ' · Changes ' + (once ? 1 : exact ? 2 : 3), 'labels');
    await ui.both(expected.join(' '),name);
}
