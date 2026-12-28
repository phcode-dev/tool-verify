import { waitForHold } from './navigation.js';
import { controls } from './controls.js';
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


const sample = () => new File(['<svg xmlns="http://www.w3.org/2000/svg" width="27" height="19"><rect width="27" height="19" fill="olive"/></svg>'], 'hill.svg', { type:'image/svg+xml' });
const converted = doc => doc.getElementById('pngFileName').textContent === 'hill.png' && doc.getElementById('pngSize').textContent === '27 × 19';

async function waitForScript(slot) {
    const end = Date.now() + 10000;
    while (!(await fetch('/waiting/' + slot)).ok) {
        requireResult(Date.now() < end, 'initial');
        await wait(25);
    }
}

export async function earlyEdit(frame, paste) {
    const slot = paste ? 1 : 2;
    const markup = '<svg xmlns="http://www.w3.org/2000/svg" width="31" height="17"><rect width="31" height="17" fill="#5588cc"/></svg>';
    frame.width = 320;
    const previous = frame.contentDocument;
    frame.src = pages[0].path;
    await waitForScript(slot);
    let doc;
    const el = id => doc.getElementById(id);
    function fill(id, value) {
        const control = el(id);
        requireResult(!control.disabled && !control.readOnly && control.getBoundingClientRect().width, 'controls');
        control.value = value;
        control.dispatchEvent(new doc.defaultView.Event('input',{ bubbles:true }));
    }
    try {
        await until(() => {
            doc = frame.contentDocument;
            return doc && doc !== previous && doc.readyState === 'interactive' && el('pngWidth') &&
                [...doc.querySelectorAll('link[rel=stylesheet]')].every(link => link.sheet);
        }, 'initial');
        if (paste) {
            fill('svgSource',markup);
            fill('pngWidth','62');
        } else {
            requireResult(!el('svgFile').disabled && el('exampleSvg').disabled && el('clearSvg').disabled && el('downloadPng').disabled,'controls');
        }
    } finally {
        requireResult((await fetch('/resume/' + slot)).ok,'initial');
    }
    await until(() => doc.readyState === 'complete' && !el('exampleSvg').disabled,'initial');
    if (!paste) el('exampleSvg').click();
    await until(() => !el('downloadPng').disabled, 'sync');
    requireResult(doc === frame.contentDocument,'navigation');
    const image = el('pngCanvas');
    if (paste) {
        requireResult(el('svgSource').value === markup && el('pngWidth').value === '62', 'recovery');
        requireResult(image.width === 62 && image.height === 34,'dimensions');
        const px = image.getContext('2d').getImageData(16,13,1,1).data;
        requireResult(px[0] === 85 && px[1] === 136 && px[2] === 204 && px[3] === 255, 'color');
    } else {
        requireResult(image.width === 64 && image.height === 64,'dimensions');
    }
    for (const action of [el('pngWidth'), doc.querySelector('.svg-png-options .tool-checkbox-label')]) {
        const box = action.getBoundingClientRect();
        requireResult(box.height >= 44 && box.width >= 44, 'bounds');
    }
}

export async function reviseAtLoad(frame) {
    const markup = '<svg xmlns="http://www.w3.org/2000/svg" width="43" height="29"><rect width="43" height="29" fill="#9a6032"/></svg>';
    for (const [index, value] of [markup, ''].entries()) {
        const slot = index + 3;
        const older = frame.contentDocument;
        frame.src = pages[0].path;
        let doc, draft;
        try {
            await until(() => {
                doc = frame.contentDocument;
                return doc && doc !== older && doc.readyState === 'interactive' &&
                    Array.from(doc.querySelectorAll('link[rel=stylesheet]')).every(node => node.sheet);
            }, 'initial');
            await waitForHold(slot, 12000);
            draft = doc.getElementById('svgSource');
            const change = text => {
                draft.value = text;
                draft.dispatchEvent(new doc.defaultView.Event('input', { bubbles:true }));
            };
            change('Old draft');
            const file = choose(doc, sample());
            change(value);
            requireResult(!file.files.length, 'selection');
        } finally {
            requireResult((await fetch('/resume/' + slot)).ok, 'initial');
        }
        await until(() => doc.readyState === 'complete' && !doc.getElementById('exampleSvg').disabled, 'initial');
        requireResult(doc === frame.contentDocument && draft.value === value, 'recovery');
        const ui = controls(frame);
        if (value) {
            await until(() => !ui.save.disabled, 'sync');
            await ui.picture('icon.png', 43, 29, () => [154,96,50,255]);
        } else requireResult(ui.save.disabled, 'controls');
    }
}
