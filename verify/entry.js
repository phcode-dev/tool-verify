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
            doc.querySelector('footer') && doc.getElementById('pngClear');
    }, 'navigation');
    const ui = uiFor(frame);
    if (before) await before(ui);
    await until(() => ui.doc.readyState === 'complete' &&
        !ui.get('pngExample').disabled, 'load-timeout');
    requireThat(ui.doc.documentElement.lang.toLowerCase() === page.lang &&
        ui.doc.querySelector('[rel=canonical]').href === 'https://phcode.dev'+(page.canonical || page.path), 'page-language');
    return ui;
}
export const waitSlot = i => until(async () => (await fetch('/waiting/'+i)).ok, 'startup-timeout');
export async function release(i) {
    requireThat((await fetch('/resume/'+i)).ok, 'events');
}

export async function firstAction(frame,item) {
    const {slot,order}=item;
    const first=pages[0];
    const route=slot===0?{ ...first, canonical:first.path, path:'/outage'+first.path }:first;
    const green='<main style="height:70px;background:#1c7744"> </main>';
    const orange='<header style="height:44px;background:#ef5c27"> </header>';
    const ui=await visit(frame,route,async a=>{
        await waitSlot(slot);
        try {
            await until(()=>Array.from(a.doc.querySelectorAll('link[rel=stylesheet]')).every(link=>link.sheet));
            requireThat(a.get('pngOpen').getBoundingClientRect().height>=43.9,'bounds');
            requireThat(a.get('pngExample').disabled && a.save.disabled,'controls');
            for (const op of order) {
                if (op==='f') a.load(green,'Evening.HTM');
                else a.type(op==='t'?orange:'');
            }
            requireThat(a.picker.files.length===Number(order.endsWith('f')),'selection');
        } finally { await release(slot); }
        if (!slot) {
            await waitSlot(4);
            await release(4);
        }
    });
    const file=order.endsWith('f'), blank=order.endsWith('x');
    if(blank) {
        await until(()=>!ui.get('pngExample').disabled);
        requireThat(!ui.input.value && ui.save.disabled && ui.get('pngClear').disabled && !ui.name.textContent,'selection');
    } else {
        await ui.png(file?'Evening.png':'preview.png',720,240,[file?[60,60,28,119,68]:[18,18,239,92,39]]);
        requireThat(ui.input.value===(file?green:orange) && ui.name.textContent===(file?'Evening.HTM':''),'selection');
    }
    return ui;
}
