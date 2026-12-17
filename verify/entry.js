import { pages } from './plan.js';

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
function requireResult(ok, code) {
    if (!ok) throw Error(code);
}
async function until(test, code) {
    const start = Date.now();
    while (!await test()) {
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

async function pending(frame, slot, check) {
    localStorage.removeItem('phcode-language');
    frame.width = 390;
    frame.height = 850;
    const previous = frame.contentDocument;
    let doc;
    const loaded = new Promise(resolve => frame.addEventListener('load', resolve, { once:true }));
    frame.src = pages[0].path;
    try {
        await until(() => {
            doc = frame.contentDocument;
            return doc !== previous && doc?.readyState === 'interactive' && doc.querySelector('main input[type=file]');
        }, 'initial');
        await until(() => Array.from(doc.querySelectorAll('link[rel=stylesheet]')).every(el => el.sheet), 'layout');
        await until(async () => (await fetch('/waiting/' + slot)).status === 204, 'initial');
        await check(doc);
    } finally {
        const response = await fetch('/resume/' + slot);
        requireResult(response.status === 204, 'initial');
        await loaded;
        requireResult(frame.contentDocument === doc, 'navigation');
    }
    return doc;
}

export async function firstPick(frame) {
    let input;
    const doc = await pending(frame, 0, async page => {
        input = choose(page, await sample());
        requireResult(input.files.length === 1, 'selection');
    });
    await until(() => input.files.length === 0 && converted(doc), 'sync');
}

export async function pendingControls(frame) {
    const get = key => frame.contentDocument.getElementById('clip' + key);
    const buttons = selector => [...frame.contentDocument.querySelectorAll('button[data-' + selector + ']')];
    const controls = () => [...buttons('frame'), ...buttons('shape'),
        ...['Point', 'X', 'Y', 'Add', 'Remove', 'Copy', 'Reset'].map(get)];
    const doc = await pending(frame, 1, page => {
        requireResult(buttons('frame').length === 2 && buttons('shape').length === 6, 'controls');
        let clicks = 0;
        const count = () => { clicks++; };
        for (const control of controls()) {
            requireResult(control?.matches(':disabled'), 'controls');
            const box = control.getBoundingClientRect();
            const style = page.defaultView.getComputedStyle(control);
            requireResult(box.width && box.height && style.visibility === 'visible' &&
                style.opacity > 0 && style.opacity < 1 && style.cursor !== 'pointer', 'layout');
            control.focus({ preventScroll:true });
            requireResult(page.activeElement !== control, 'controls');
            control.addEventListener('click', count);
            control.click();
            control.removeEventListener('click', count);
        }
        requireResult(clicks === 0 && !get('File').disabled, 'events');
    });
    const win = doc.defaultView;
    const check = points => {
        const path = 'polygon(' + points + ')';
        requireResult(get('Css').textContent === 'clip-path: ' + path + ';' && get('Copy').matches(':enabled'), 'css');
        requireResult(win.getComputedStyle(get('Image')).clipPath === path, 'preview');
    };
    const editable = controls().filter(el => el !== get('Reset'));
    await until(() => editable.every(el => el.matches(':enabled') && win.getComputedStyle(el).opacity === '1'), 'recovery');
    check('25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%');
    const wide = doc.querySelector('[data-frame=wide]');
    wide.click();
    const image = get('Image').getBoundingClientRect();
    requireResult(wide.getAttribute('aria-pressed') === 'true' && Math.abs(image.width / image.height - 16 / 9) < 0.01, 'preview');
    const diamond = '50% 0%, 100% 50%, 50% 100%, 0% 50%';
    doc.querySelector('[data-shape=diamond]').click();
    check(diamond);
    get('Point').selectedIndex = 1;
    get('Point').dispatchEvent(new win.Event('change', { bubbles:true }));
    requireResult(get('X').value === '100' && get('Y').value === '50', 'selection');
    for (const [axis, value] of [['X', 82], ['Y', 34]]) {
        get(axis).value = value;
        get(axis).dispatchEvent(new win.Event('input', { bubbles:true }));
    }
    const edited = '50% 0%, 82% 34%, 50% 100%, 0% 50%';
    check(edited);
    get('Add').click();
    check('50% 0%, 82% 34%, 66% 67%, 50% 100%, 0% 50%');
    get('Remove').click();
    check(edited);
    get('Reset').click();
    check(diamond);
    requireResult(get('Reset').disabled && wide.getAttribute('aria-pressed') === 'true', 'reset');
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
