import { waitForHold } from './navigation.js';
import { openPage } from './controls.js';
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
        const response = await fetch('/resume/1');
        requireResult(response.status === 204, 'initial');
    }
    await loaded;
    requireResult(frame.contentDocument === doc, 'navigation');
    await until(() => input.files.length === 0 && converted(doc), 'sync');
}


const sample = () => new File(['<h2>North pier</h2>'], 'pier.html', { type:'text/html' });
const converted = doc => doc.getElementById('markdown-result').value.trim() === '## North pier' && doc.getElementById('result-filename').textContent === 'pier.md';

export async function reviseAtLoad(frame) {
    const markup = '<h1>West garden</h1>';
    for (const [index, value] of [markup, ''].entries()) {
        const slot = index + 2;
        const arrival = openPage();
        frame = document.querySelector('iframe');
        const older = frame.contentDocument;
        let doc, draft;
        try {
            await until(() => {
                doc = frame.contentDocument;
                return doc && doc !== older && doc.readyState === 'interactive' &&
                    Array.from(doc.querySelectorAll('link[rel=stylesheet]')).every(node => node.sheet);
            }, 'initial');
            await waitForHold(slot, 12000);
            draft = doc.getElementById('html-source');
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
        const ui = await arrival;
        requireResult(ui.doc === doc && draft.value === value, 'recovery');
        if (value) {
            await ui.ready('# West garden');
            await ui.save('document.md', '# West garden');
        } else requireResult(!ui.output.value && ui.get('download').disabled, 'controls');
    }
}
