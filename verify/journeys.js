import {start} from './entry.js';
import {check,same,click,set,save,visible} from './controls.js';

const query='?foreground=002244A1&background=556677BC&canvas=FFFDFB&target=pair-3';
export async function run(frame,{id,kind,lang}){
    const early=id==='open'?doc=>{
        const pending=[...doc.querySelectorAll('#contrastCheckerPanel button,#contrastCheckerPanel input,#contrastCheckerPanel select')];
        check(pending.length>10 && pending.every(el=>el.matches(':disabled')),'initial');
    }:undefined;
    const shared=kind==='link'||id==='layers';
    const app=await start(frame,'#contrastCheckerForegroundInput',{early,query:shared?query:''});
    const elem=k=>app.get('contrastChecker'+k);
    const field=elem('ForegroundInput'),back=elem('BackgroundInput'),target=elem('SuggestionTarget');
    const bounds=target.getBoundingClientRect();
    check(bounds.width>=44&&bounds.height>=44,'bounds');
    const ratio=()=>elem('Ratio').textContent;
    const handoff=()=>visible(elem('PhoenixHandoff'));
    const view=()=>[field.value,back.value,elem('CanvasInput').value,target.value,ratio(),elem('CssOutput').value,
        elem('Panel').style.getPropertyValue('--contrast-resolved-background'),elem('AaNormal').dataset.pass,
        field.getAttribute('aria-invalid'),handoff()];
    const change=()=>{
        set(field,'#FFFFFF');set(back,'#000000');same(ratio(),'21.00:1');check(handoff());
    };
    if(shared){
        same(view().slice(0,4),['#002244A1','#556677BC','#FFFDFB','pair-3']);check(!handoff());
    }
    if(early){
        const [text,surface]=view();click(elem('SwapBtn'));same(view().slice(0,2),[surface,text]);return;
    }
    if(kind){
        if(kind==='custom')change();
        if(kind==='goal')set(target,'aaa-normal');
        if(kind==='unfinished')set(field,'#xy');
        const initial=view();
        if(kind==='goal')same(initial[3],'aaa-normal');
        if(kind==='unfinished'){same(initial[0],'#xy');same(initial[8],'true');}
        await app.language(lang);
        same(view(),initial,'active-language');return;
    }
    if(id==='plain'||id==='restart'){
        const baseline=view();
        if(id==='restart'){
            change();set(target,'pair-3');click(elem('ResetBtn'));same(view(),baseline,'reset');
        }
        const next=await app.language('de',true);
        same(next.getElementById(field.id).value,baseline[0]);return;
    }
    if(id==='layers'){
        const read=async()=>new TextDecoder().decode(await save(elem('DownloadBtn'),'contrast-colors.css'));
        const css=await read();
        for(const c of ['foreground: #002244A1','background: #556677BC','canvas: #FFFDFB'])check(css.includes('--contrast-'+c+';'),'css');
        same(css.trim(),view()[5],'css');
        const before=view();
        await app.language('de');same(view(),before,'active-language');same(await read(),css,'css');return;
    }
    check(id==='amend');
    change();set(field,'#z');
    const error=elem('ForegroundError'),before=error.textContent;
    check(visible(error)&&before);
    await app.language('de');
    check(visible(error)&&error.textContent!==before,'translation');
    same(field.value,'#z');same(ratio(),'21.00:1');
    set(field,'#000000');same(ratio(),'1.00:1');check(!visible(error)&&elem('AaNormal').dataset.pass==='false','recovery');
}
