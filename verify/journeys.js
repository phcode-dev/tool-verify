import { textMode } from './plan.js';
import { checkValue, waitFor } from './controls.js';
import { visitor } from './locales.js';

export async function exercise(ui, test) {
    const { right, left, win, doc, get, click, run, write, copyId } = ui;
    if (test === 'decline-copy') {
        let received;
        Object.defineProperty(win.navigator, 'clipboard', { configurable:true, value:{
            writeText: async value => { received = value; throw new win.DOMException('declined','NotAllowedError'); }
        } });
        doc.execCommand = () => false;
        run(visitor);
        click(copyId(false));
        await waitFor(() => received === visitor[1], 'copy');
        await waitFor(() => Array.from(doc.querySelectorAll('[role="status"],[role="alert"],[aria-live],.tool-toast'))
            .some(el => el.getClientRects().length && /blocked|fail|manual|couldn|unable/i.test(el.textContent)), 'copy');
        checkValue(right.value === visitor[1] && left.value === visitor[0], 'copy');
    } else {
        run(visitor);
        const input = textMode ? right : left;
        if (test === 'symbols') run(['1+2 /','1+2%20%2F'],true);
        write(input, test === 'symbols' ? '%80' : test === 'other-bytes' ? '/w==' : 'T===');
        click('decodeBtn');
        await waitFor(() => get('errorDisplay').getClientRects().length && get('errorDisplay').textContent.trim(), 'recovery');
        checkValue(textMode ? left.value === visitor[0] || !left.value : right.value === '', 'recovery');
        run(visitor,true);
        ui.reset();
    }
}
