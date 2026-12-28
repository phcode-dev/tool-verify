import {cases, pages} from './plan.js';
import {start} from './locales.js';
import {check} from './journeys.js';
import {ensure} from './controls.js';

export async function run(item) {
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
