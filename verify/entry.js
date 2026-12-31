import { pages } from './plan.js';
import { uiFor, requireThat, until } from './controls.js';

export async function visit(frame, page = pages[0], before) {
    localStorage.removeItem('phcode-language');
    const old = frame.contentDocument;
    frame.width = 390;
    frame.height = 840;
    frame.src = page.path;
    return ready(frame, old, page, before);
}
export async function ready(frame, old, page, before) {
    await until(() => {
        const doc = frame.contentDocument;
        return doc && doc !== old && doc.location.pathname === page.path &&
            doc.querySelector('footer') && doc.getElementById('hdClear');
    }, 'navigation');
    const ui = uiFor(frame);
    if (before) await before(ui);
    await until(() => ui.doc.readyState === 'complete' &&
        !ui.get('hdExample').disabled, 'load-timeout');
    requireThat(ui.doc.documentElement.lang.toLowerCase() === page.lang &&
        ui.doc.querySelector('[rel=canonical]').href === 'https://phcode.dev'+(page.canonical || page.path), 'page-language');
    return ui;
}
export const waitSlot = i => until(async () => (await fetch('/waiting/'+i)).ok, 'startup-timeout');
export async function release(i) {
    requireThat((await fetch('/resume/'+i)).ok, 'events');
}
export function state(ui, name) {
    return until(() => ui.get('hdPanel').dataset.state === name, 'preview');
}

export async function openEarly(frame, test) {
    const red = 'Lemon &amp; lime';
    const blue = '&sect; Forty';
    const { slot, order } = test;
    const first = pages[0];
    const route = slot === 0 ? { ...first, canonical:first.path, path:'/outage'+first.path } : first;
    const ui = await visit(frame, route, async api => {
        await waitSlot(slot);
        try {
            await until(() => Array.from(api.doc.querySelectorAll('link[rel=stylesheet]')).every(link => link.sheet));
            requireThat(api.picker.labels[0].getBoundingClientRect().height >= 44, 'bounds');
            requireThat(api.get('hdExample').disabled, 'controls');
            for (const input of order) {
                if (input === 'o') api.load(red, 'Aster.HTM');
                else api.type(input === 't' ? blue : '');
            }
            requireThat(api.picker.files.length === Number(order.endsWith('o')), 'selection');
        } finally { await release(slot); }
        if (!slot) {
            await waitSlot(5);
            await release(5);
        }
    });
    const opened = order.endsWith('o'), blank = order.endsWith('x');
    await state(ui, blank ? 'Ready' : 'Changed');
    requireThat(ui.input.value === (opened ? red : blank ? '' : blue));
    requireThat(ui.name.textContent === (opened ? 'Aster.HTM' : 'source.txt'),'labels');
    if (blank) {
        requireThat(ui.get('hdCopy').disabled && ui.get('hdDownload').disabled, 'controls');
    } else {
        requireThat(ui.get('hdResult').value === (opened ? 'Lemon & lime' : '§ Forty'));
    }
    return ui;
}
