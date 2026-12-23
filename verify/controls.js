import { pages, slug } from './plan.js';

export function check(condition, code = 'sync') {
    if (!condition) throw new Error(code);
}

export async function until(condition, code = 'action-timeout') {
    const limit = performance.now() + 12000;
    while (!await condition()) {
        check(performance.now() < limit, code);
        await new Promise(resolve => setTimeout(resolve, 36));
    }
}

export const picker = slug === 'color-picker';
const names = picker ? {
    code:'colorPickerHexInput', triplet:'colorPickerRgbInput', hue:'colorPickerHslInput',
    alpha:'colorPickerAlphaInput', paper:'colorPickerBackgroundInput', well:'colorPickerNativeInput',
    ratio:'colorPickerContrastRatio', reset:'colorPickerResetBtn', feedback:'colorPickerStatus'
} : {
    code:'hexInput', triplet:'rgbInput', hue:'hslInput', alpha:'alphaInput',
    paper:'contrastBackgroundInput', well:'hexNativeInput', ratio:'contrastRatio',
    reset:'hexConverterResetBtn', feedback:'hexConverterStatus'
};

export async function open(frame, hold) {
    localStorage.removeItem('phcode-language');
    const old = frame.contentDocument;
    frame.width = 360;
    frame.height = 840;
    frame.src = pages[0].path;
    if (hold !== undefined) await waiting(hold);
    await until(() => {
        const doc = frame.contentDocument;
        return doc && doc !== old && doc.location.pathname === pages[0].path && doc.getElementById(names.reset) &&
               doc.getElementById(names.paper);
    }, 'load-timeout');
    const doc = frame.contentDocument;
    const el = key => doc.getElementById(names[key]);
    const read = key => el(key).value;
    const notice = () => el('feedback').textContent.trim();
    const ratio = () => el('ratio').textContent.trim();
    const field = key => {
        const node = el(key);
        node.focus();
        return node;
    };
    const dispatch = node => node.dispatchEvent(new doc.defaultView.Event('input', {bubbles:true}));
    const change = (key, value) => {
        const node = field(key);
        node.value = value;
        dispatch(node);
    };
    const append = (key, part) => {
        const node = el(key);
        check(doc.activeElement === node, 'selection');
        node.setRangeText(part, node.selectionStart, node.selectionEnd, 'end');
        dispatch(node);
    };
    const language = code => doc.querySelector('button.language-option[data-lang="' + code + '"]');
    const ready = () => until(() => !el('reset').disabled && language('es') && doc.readyState === 'complete', 'load-timeout');
    if (hold === undefined) await ready();
    else check(el('reset').disabled, 'initial');
    return {frame, doc, el, read, change, ratio, field, append, notice, ready, language};
}

export async function waiting(slot) {
    await until(async () => (await fetch('/waiting/' + slot)).status === 204, 'startup-timeout');
}
export async function release(slot) {
    check((await fetch('/resume/' + slot)).status === 204, 'initial');
}
