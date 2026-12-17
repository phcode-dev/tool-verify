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
const converted = doc => doc.getElementById('ratioValue').textContent === '27:19';
