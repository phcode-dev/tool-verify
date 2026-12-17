import { pages } from './plan.js';

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
function requireResult(ok, code) {
    if (!ok) throw Error(code);
}
async function until(test, code) {
    const start = Date.now();
    while (!test()) {
        requireResult(Date.now() - start < 12000, code);
        await wait(25);
    }
}

// This uses the browser's native label activation, then supplies an in-memory
// file. No OS dialog or real files on the device are used by this driver.
function choose(doc, file) {
    const win = doc.defaultView;
    const input = doc.querySelector('main input[type=file]');
    const label = input.labels[0];
    const box = label.getBoundingClientRect();
    requireResult(input && input.accept && !input.disabled && box.width >= 44 && box.height >= 44, 'controls');
    let clicks = 0;
    const intercept = event => { clicks++; event.preventDefault(); };
    input.addEventListener('click', intercept);
    label.click();
    input.removeEventListener('click', intercept);
    requireResult(clicks === 1, 'events');
    const transfer = new win.DataTransfer();
    // Keep the File and its ArrayBuffer in the same browser realm as the tool.
    transfer.items.add(new win.File([file], file.name, { type: file.type }));
    input.files = transfer.files;
    input.dispatchEvent(new win.Event('change', { bubbles: true }));
    return input;
}

export async function firstPick(frame) {
    localStorage.removeItem('phcode-language');
    frame.width = 390;
    frame.height = 850;
    let doc, input;
    const loaded = new Promise(resolve => frame.addEventListener('load', resolve, { once:true }));
    frame.src = pages[0].path;
    try {
        await until(() => {
            doc = frame.contentDocument;
            return doc?.readyState === 'interactive' && doc.querySelector('main input[type=file]');
        }, 'initial');
        await until(() => Array.from(doc.querySelectorAll('link[rel=stylesheet]')).every(el => el.sheet), 'layout');
        input = choose(doc, await sample());
        requireResult(input.files.length === 1, 'selection');
    } finally {
        const response = await fetch('/resume');
        requireResult(response.status === 204, 'initial');
    }
    await loaded;
    requireResult(frame.contentDocument === doc, 'navigation');
    await until(() => input.files.length === 0 && converted(doc), 'sync');
}


const sample = (ext = 'md') => new File(['# North pier'], 'lighthouse.' + ext, { type:'text/plain' });
const converted = doc => doc.getElementById('mdInput').value === '# North pier';

// Read the main XML part of a small generated OOXML download in the browser.
async function wordText(buffer) {
    const view = new DataView(buffer);
    const u16 = p => view.getUint16(p, true);
    const u32 = p => view.getUint32(p, true);
    const end = buffer.byteLength - 22;
    requireResult(end >= 0 && u32(0) === 0x04034b50 && u32(end) === 0x06054b50, 'preview');
    let start = u32(end + 16);
    while (start < end) {
        requireResult(u32(start) === 0x02014b50, 'preview');
        const length = u16(start + 28);
        const name = new TextDecoder().decode(buffer.slice(start + 46, start + 46 + length));
        if (name === 'word/document.xml') {
            const local = u32(start + 42);
            const content = local + 30 + u16(local + 26) + u16(local + 28);
            const compressed = new Blob([buffer.slice(content, content + u32(start + 20))]);
            const xml = u16(start + 10) === 0 ? await compressed.text() :
                await new Response(compressed.stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
            const doc = new DOMParser().parseFromString(xml, 'application/xml');
            return Array.from(doc.getElementsByTagNameNS('*', 't'), el => el.textContent).join('');
        }
        start += 46 + length + u16(start + 30) + u16(start + 32);
    }
    throw Error('preview');
}

export async function documentCheck(frame, item) {
    localStorage.removeItem('phcode-language');
    const loaded = new Promise(resolve => frame.addEventListener('load', resolve, { once:true }));
    frame.width = 390;
    frame.src = pages[item.page || 0].path;
    await loaded;
    const doc = frame.contentDocument;
    const win = frame.contentWindow;
    await until(() => doc.documentElement.lang.toLowerCase() === pages[item.page || 0].lang, 'language');
    const file = await sample(item.ext);
    choose(doc, file);
    await until(() => converted(doc), 'sync');
    const button = doc.getElementById('convertDocxBtn');
    const link = win.HTMLAnchorElement.prototype;
    const normal = link.click;
    const create = win.URL.createObjectURL;
    const downloads = new Map();
    let output;
    try {
        // A download anchor can be detached. Read the Blob when it is activated.
        win.URL.createObjectURL = function (data) {
            const url = create.call(this, data);
            downloads.set(url, data);
            return url;
        };
        link.click = function () {
            if (!this.download) return normal.call(this);
            output = { file: this.download, bytes: downloads.get(this.href).arrayBuffer() };
        };
        button.click();
        await until(() => output, 'events');
        requireResult(output.file === 'lighthouse.docx', 'labels');
        const bytes = await output.bytes;
        requireResult((await wordText(bytes)).trim() === 'North pier', 'preview');
    } finally {
        link.click = normal;
        win.URL.createObjectURL = create;
    }
}
