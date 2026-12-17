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

async function picture() {
    const canvas = document.createElement('canvas');
    canvas.width = 27;
    canvas.height = 19;
    const pen = canvas.getContext('2d');
    pen.fillStyle = 'olive';
    pen.fillRect(0, 0, 27, 19);
    return new File([await new Promise(resolve => canvas.toBlob(resolve))], 'hill.png', { type:'image/png' });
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


const sample = picture;
const converted = doc => !doc.getElementById('clipSample').hidden && doc.getElementById('clipImage').naturalWidth === 27 && doc.getElementById('clipImage').naturalHeight === 19;

async function load(frame) {
    localStorage.removeItem('phcode-language');
    const loaded = new Promise(resolve => frame.addEventListener('load', resolve, { once:true }));
    frame.width = 390;
    frame.src = pages[0].path;
    await loaded;
    const doc = frame.contentDocument;
    await until(() => doc.querySelector('button.language-option[data-lang="de"]'), 'language');
    return doc;
}
async function select(doc, code) {
    const menu = [...doc.querySelectorAll('.language-selector-btn')].find(b => b.getClientRects().length);
    menu.click();
    const item = doc.querySelector('.language-selector.open button[data-lang="' + code + '"]');
    requireResult(item, 'language');
    item.click();
}

export async function change(frame, pristine) {
    const doc = await load(frame);
    const byId = key => doc.getElementById(key);
    if (pristine) {
        const completed = new Promise(resolve => frame.addEventListener('load', resolve, {once:true}));
        await select(doc, 'de');
        await completed;
        requireResult(frame.contentWindow.location.pathname === '/tools/de/clip-path-generator.html' &&
            frame.contentDocument.documentElement.lang === 'de', 'navigation');
        return;
    }
    doc.querySelector('[data-shape=diamond]').click();
    doc.querySelector('[data-frame=wide]').click();
    const handle = byId('clipStage').querySelectorAll('button')[1];
    handle.focus();
    handle.dispatchEvent(new doc.defaultView.KeyboardEvent('keydown', { key:'ArrowLeft', bubbles:true, cancelable:true }));
    const before = byId('clipCss').textContent;
    requireResult(before.includes('99% 50%'), 'css');
    choose(doc, await picture());
    await until(() => converted(doc), 'preview');
    const url = byId('clipImage').src;
    const point = byId('clipPoint').value;
    for (const code of ['de', 'ar', 'en']) {
        await select(doc, code);
        await until(() => frame.contentDocument?.documentElement.lang === code, 'language');
        requireResult(doc === frame.contentDocument && byId('clipCss').textContent === before &&
            byId('clipImage').src === url && converted(doc) && byId('clipPoint').value === point &&
            doc.querySelector('[data-frame=wide]').getAttribute('aria-pressed') === 'true', 'sync');
    }
}
