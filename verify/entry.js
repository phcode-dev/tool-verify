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
            doc.querySelector('footer') && doc.getElementById('hcClear');
    }, 'navigation');
    const ui = uiFor(frame);
    if (before) await before(ui);
    await until(() => ui.doc.readyState === 'complete' &&
        !ui.get('hcExample').disabled, 'load-timeout');
    requireThat(ui.doc.documentElement.lang.toLowerCase() === page.lang &&
        ui.doc.querySelector('[rel=canonical]').href === 'https://phcode.dev'+(page.canonical || page.path), 'page-language');
    return ui;
}
export const waitSlot = i => until(async () => (await fetch('/waiting/'+i)).ok, 'startup-timeout');
export async function release(i) {
    requireThat((await fetch('/resume/'+i)).ok, 'events');
}
export function state(ui, name) {
    return until(() => ui.get('hcPanel').dataset.state === name, 'preview');
}

export async function openEarly(frame, test) {
    const red = '<section style="color:maroon">Aster</section>';
    const blue = '<em style="color:navy">Heather</em>';
    const { slot, order } = test;
    const first = pages[0];
    const route = slot === 0 ? { ...first, canonical:first.path, path:'/outage'+first.path } : first;
    const ui = await visit(frame, route, async api => {
        await waitSlot(slot);
        try {
            await until(() => Array.from(api.doc.querySelectorAll('link[rel=stylesheet]')).every(link => link.sheet));
            requireThat(api.picker.labels[0].getBoundingClientRect().height >= 44, 'bounds');
            requireThat(api.get('hcExample').disabled, 'controls');
            for (const input of order) {
                if (input === 'o') api.load(red, 'Aster.HTM');
                else api.type(input === 't' ? blue : '');
            }
            requireThat(api.picker.files.length === Number(order.endsWith('o')), 'selection');
        } finally { await release(slot); }
        if (!slot) {
            // The first visit also exercises losing both optional highlighting and
            // the parser. Let either request arrive first.
            await Promise.all([6,7].map(async id => { await waitSlot(id); await release(id); }));
        } else if (test.id === 'entry-position') {
            await waitSlot(9);
            try {
                await state(api, 'Changed');
                requireThat(!api.input.hidden && api.input.value === red, 'initial');
                requireThat(api.input.selectionStart === 0 && api.input.selectionEnd === 0, 'selection');
            } finally { await release(9); }
        }
    });
    const opened = order.endsWith('o'), blank = order.endsWith('x');
    await state(ui, slot === 0 ? 'Failed' : blank ? 'Ready' : 'Changed');
    requireThat(ui.input.value === (opened ? red : blank ? '' : blue));
    requireThat(ui.name.textContent === (opened ? 'Aster.HTM' : 'index.html'),'labels');
    if (!slot || blank) {
        requireThat(ui.get('hcCopy').disabled && ui.get('hcDownload').disabled, 'controls');
    } else {
        requireThat(ui.get('hcResult').value === (opened ? '<section>Aster</section>' : '<em>Heather</em>'));
    }
    if (test.id === 'entry-position') {
        await until(() => ui.doc.querySelector('#hcSourceEditor .cm-content'));
        ui.paste('Note ');
        await until(() => ui.input.value !== red);
        requireThat(ui.input.value === 'Note '+red, 'selection');
        await state(ui, 'Changed');
        requireThat(ui.get('hcResult').value === 'Note <section>Aster</section>', 'preview');
    }
    return ui;
}
