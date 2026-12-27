import {cases, pages} from './plan.js';
import {start} from './locales.js';
import {check} from './journeys.js';
import {ensure} from './controls.js';

import {waitForHold} from './navigation.js';
import {waitFor,pauseLayout} from './controls.js';

async function delayedMode() {
    const fr=pages.find(p=>p.lang==='fr');
    const previous=document.querySelector('iframe').contentDocument;
    const opening=start(fr);
    await waitForHold(0,20000);
    let before;
    try {
        const frame=document.querySelector('iframe');
        await waitFor(()=>frame.contentDocument!==previous && frame.contentDocument.querySelector('#imageChoose:enabled'),'initial');
        const page=frame.contentDocument;
        before=page.querySelector('#imageQualityValue').textContent;
        ensure(!!before && page.querySelector('#imageQuality').getAttribute('aria-valuetext')===before &&
            !page.querySelector('button.language-option'),'initial');
    } finally {
        ensure((await fetch('/resume/0')).status===204,'navigation');
    }
    const ui=await opening;
    const words=await (await fetch(pages[0].delays[0])).json();
    ensure(before===words.strings.P2W_QUALITY_UNUSED && ui.el('imageQualityValue').textContent===before,'translation');
    ensure(!ui.win.performance.getEntriesByType('resource').some(e=>/\/strings\/translated\/fr\.json/.test(e.name)),'events');
    const mode=ui.el('imageCompression');
    mode.value='lossy';
    mode.dispatchEvent(new ui.win.Event('change',{bubbles:true}));
    await ui.change('ar');
    await pauseLayout(ui.win);
    ensure(ui.el('imageQualityValue').textContent==='80%' && ui.el('imageQuality').getAttribute('aria-valuetext')==='80%' && !ui.errors.length,'sync');
}
export async function run(item) {
    if(item.id==='early-mode') return delayedMode();
    const width=item.id.startsWith('above-') ? Number(item.id.split('-')[2]) : undefined;
    const page=pages.find(p=>p.lang===(item.lang || 'en'));
    const ui=await start(item.probe ? {...page,path:item.probe+page.path} : page, width, width===320 ? 900 : 844);
    const ext=ui.win.location.pathname.split('-').at(-1).split('.')[0];
    await check(ui,ext,item);
    ensure(!ui.errors.length,'browser');
}

async function exerciseAll() {
    const report=[];
    const {start, end}=document.documentElement.dataset;
    const items=start===undefined ? cases : cases.slice(Number(start),Number(end));
    for(const item of items) {
        let clock, status='pass';
        try {
            await Promise.race([run(item),new Promise((_,reject)=>{
                clock=setTimeout(()=>reject(Error('timeout')),42000);
            })]);
        } catch (e) {
            status=e?.message && e.message!=='pass' ? e.message : 'browser';
        } finally { clearTimeout(clock); }
        report.push({id:item.id,status});
        if(status!=='pass') break;
        if(report.length===1 || report.length%5===0 || report.length===items.length)
            await fetch('/progress/'+report.length);
    }
    await fetch('/done',{method:'POST',body:JSON.stringify(report)});
}
await exerciseAll();
