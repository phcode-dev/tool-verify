import { pages } from './plan.js';
import { waitForHold } from './navigation.js';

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
    const pen = canvas.getContext('2d', { willReadFrequently: true });
    pen.fillStyle = 'olive';
    pen.fillRect(0, 0, 27, 19);
    const png = await new Promise(resolve => canvas.toBlob(resolve));
    requireResult(png?.type === 'image/png', 'preview');
    const url = URL.createObjectURL(png);
    try {
        const image = new Image();
        image.src = url;
        await image.decode();
        requireResult(image.naturalWidth === 27 && image.naturalHeight === 19, 'preview');
    } finally {
        URL.revokeObjectURL(url);
    }
    return new File([png], 'hill.png', { type: png.type });
}

export async function firstPick(frame) {
    localStorage.removeItem('phcode-language');
    frame.width = 390;
    frame.height = 850;
    // Verify the generated input independently before opening the tool.
    // File selection still happens while its application module is blocked.
    const file = await sample();
    let doc, input;
    const loaded = new Promise(resolve => frame.addEventListener('load', resolve, { once:true }));
    frame.src = pages[0].path;
    // First paint can precede the script request. Confirm that the server
    // has paused it before choosing the file or trying to resume the request.
    await waitForHold(0, 12000);
    try {
        await until(() => {
            doc = frame.contentDocument;
            return doc?.readyState === 'interactive' && doc.querySelector('main input[type=file]');
        }, 'initial');
        await until(() => Array.from(doc.querySelectorAll('link[rel=stylesheet]')).every(el => el.sheet), 'layout');
        // A file picker cannot be clicked before the tool is visible. Wait
        // for the iframe's own paint, not the parent or a blank animation
        // frame. The case deadline stays active and the module stays held.
        const win = doc.defaultView;
        if (win.PerformanceObserver?.supportedEntryTypes?.includes('paint')) {
            await new Promise(resolve => {
                const observer = new win.PerformanceObserver(records => {
                    if (!records.getEntries().some(e => e.name === 'first-contentful-paint')) return;
                    observer.disconnect();
                    resolve();
                });
                observer.observe({ type: 'paint', buffered: true });
            });
        } else {
            await new Promise(resolve => win.requestAnimationFrame(() => win.requestAnimationFrame(resolve)));
        }
        requireResult(doc.visibilityState === 'visible' && doc.readyState === 'interactive', 'initial');
        requireResult((await fetch('/waiting')).status === 204, 'startup-timeout');
        input = choose(doc, file);
        requireResult(input.files.length === 1, 'selection');
    } finally {
        const response = await fetch('/resume');
        requireResult(response.status === 204, 'recovery');
    }
    await loaded;
    requireResult(frame.contentDocument === doc, 'navigation');
    try {
        await until(() => input.files.length === 0 && converted(doc), 'sync');
    } catch (error) {
        // Only report the failed stage. Never print the page or file contents.
        requireResult(input.files.length === 0, 'selection');
        requireResult(!doc.querySelector('.tool-panel[aria-busy="true"]'), 'action-timeout');
        requireResult(!doc.getElementById('ratioError').textContent, 'preview');
        throw error;
    }
}


const sample = picture;
const converted = doc => doc.getElementById('ratioValue').textContent === '27:19';
