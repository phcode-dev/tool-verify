import { pages, textMode } from './plan.js';
import { controls, checkValue, waitFor } from './controls.js';

export async function visit(frame, page = pages[0], before) {
    localStorage.removeItem('phcode-language');
    const old = frame.contentDocument;
    frame.width = 390;
    frame.height = 864;
    frame.src = page.path;
    return readyPage(frame, page, old, before);
}

// Navigation can commit before the parser has created the document element.
// Reuse the destination reached by the visitor, including its real load state.
export async function readyPage(frame, page, old, before) {
    const current = () => {
        const doc = frame.contentDocument;
        return doc && doc !== old && doc.location.pathname === page.path &&
            doc.getElementById('decodeBtn') && doc.getElementById('errorDisplay');
    };
    await waitFor(current, 'load-timeout');
    const ui = controls(frame);
    if (before) await before(ui);
    await waitFor(() => current() && frame.contentDocument === ui.doc && ui.doc.readyState === 'complete' && ui.available(), 'load-timeout');
    checkValue(ui.doc.documentElement.lang.toLowerCase() === page.lang, 'page-language');
    checkValue(ui.doc.querySelector('link[rel=canonical]').href === 'https://phcode.dev' + page.path, 'navigation');
    return ui;
}

export async function opening(frame, item) {
    const { id, delay } = item;
    const plain = 'Hello 6', code = 'V2VzdA==';
    const ui = await visit(frame, pages[0], async controls => {
        const { left, right, write, get } = controls;
        await waitFor(async () => (await fetch('/waiting/' + delay)).ok, 'startup-timeout');
        try {
            for (const button of ['encodeBtn','decodeBtn','clearBtn', ...(textMode ? ['copyTextBtn','copyBase64Btn'] : ['copyBtn'])]) {
                checkValue(get(button).disabled, 'controls');
            }
            if (id.startsWith('erase-')) {
                const input = id.endsWith('left') ? left : right;
                write(input,'discard');
                write(input,'');
            } else if (id !== 'locked') {
                for (const side of id.split('-')) {
                    if (side === 'left') write(left, plain);
                    if (side === 'right') write(right, code);
                }
            }
        } finally {
            checkValue((await fetch('/resume/'+delay)).ok, 'events');
        }
    });
    if (id === 'locked') checkValue(ui.left.value && ui.right.value, 'initial');
    if (id.startsWith('erase-')) checkValue(ui.left.value === '' && ui.right.value === '', 'reset');
    if (id.includes('left') && !id.startsWith('erase-')) checkValue(ui.left.value === plain);
    if (id.includes('right') && !id.startsWith('erase-')) checkValue(ui.right.value === code);
    ui.run(textMode ? ['Tea','VGVh'] : ['Tea #','Tea%20%23']);
}
