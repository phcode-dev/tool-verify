import { textMode } from './plan.js';

export function checkValue(ok, why='sync') {
    if (!ok) throw Error(why);
}
export async function waitFor(test, why='action-timeout') {
    const start = Date.now();
    while (!await test()) {
        checkValue(Date.now()-start < 12500, why);
        await new Promise(resolve => setTimeout(resolve,30));
    }
}
export function controls(frame) {
    const doc = frame.contentDocument, win = doc.defaultView;
    const get = id => doc.getElementById(id);
    const left = get(textMode ? 'textInput' : 'urlInput');
    const right = get(textMode ? 'base64Input' : 'urlOutput');
    const click = id => {
        checkValue(get(id) && !get(id).disabled, 'controls');
        get(id).click();
    };
    function write(target, value) {
        checkValue(!target.readOnly && !target.disabled, 'controls');
        target.value = value;
        target.dispatchEvent(new win.Event('input', { bubbles:true }));
    }
    function reset() {
        click('clearBtn');
        checkValue(left.value === '' && right.value === '', 'reset');
    }
    const output = back => (textMode && back ? left : right);
    const copyId = back => textMode ? back ? 'copyTextBtn' : 'copyBase64Btn' : 'copyBtn';
    function run([plain, encoded], back = false) {
        write(back && textMode ? right : left, back ? encoded : plain);
        if (!textMode) checkValue(!right.value, 'sync');
        click(back ? 'decodeBtn' : 'encodeBtn');
        checkValue(output(back).value === (back ? plain : encoded), 'sync');
        checkValue(!get('errorDisplay').getClientRects().length, 'recovery');
    }
    const option = code => doc.querySelector('button.language-option[data-lang="' + code + '"]');
    const available = () => option('fr') && !get('encodeBtn').disabled;
    async function language(code) {
        checkValue(option(code), 'language-menu');
        option(code).click();
        await waitFor(() => frame.contentDocument === doc && doc.documentElement.lang.toLowerCase() === code, 'switch-timeout');
    }
    return { doc, win, frame, get, click, write, left, right, run, reset, language, output, available, copyId };
}
