import { loadState } from './navigation.js';
import {pages} from './plan.js';
import {ensure,waitFor,visible,editor,sides,other,draft,click,result} from './controls.js';

function transferEvent(ui,node,type,transfer,key='dataTransfer') {
    const e=new ui.win.Event(type,{bubbles:true,cancelable:true,composed:true});
    Object.defineProperty(e,key,{value:transfer});
    return node.dispatchEvent(e);
}
function input(ui,area,value) {
    area.value=value;
    area.dispatchEvent(new ui.win.Event('input',{bubbles:true}));
}
export function paste(ui,side,value) {
    const area=editor(ui,side);
    ensure(visible(area),'controls');
    area.focus({preventScroll:true});
    const box=new ui.win.DataTransfer();
    box.setData('text/plain',value);
    const native=transferEvent(ui,area,'paste',box,'clipboardData');
    // Synthetic paste has no browser default action in a plain textarea.
    if (native && area.tagName==='TEXTAREA') input(ui,area,value);
}
export function pick(ui,side,value,via='file',name='notes.json') {
    const {win,c}=ui;
    const transfer=new win.DataTransfer();
    transfer.items.add(new win.File([value],name,{type:'application/json'}));
    if (via==='drop'||via==='editor') {
        const target=via==='editor'?editor(ui,side):c(side+'Editor');
        transferEvent(ui,target,'dragover',transfer);
        ensure(!transferEvent(ui,target,'drop',transfer),'selection');
    } else {
        const field=c(side+'File');
        field.files=transfer.files;
        field.dispatchEvent(new win.Event('change',{bubbles:true}));
    }
}
export async function submit(ui,left,right,first='Original',via='paste') {
    const pair={Original:left,Changed:right};
    if (via==='paste') {
        for (const side of [first,other(first)]) paste(ui,side,pair[side]);
        click(ui,'CompareBtn');
    } else {
        pick(ui,first,pair[first],via);
        await waitFor(()=>draft(ui,first)===pair[first],'selection');
        ensure(!visible(ui.c('DiffBar')) && !textError(ui),'initial');
        pick(ui,other(first),pair[other(first)],via);
    }
}
const textError=ui=>ui.c('Error').textContent.trim();
export async function compare(ui,left,right,first,via) {
    await submit(ui,left,right,first,via);
    await result(ui);
}

const pending='/waiting/',resume='/resume/';
async function held(slot,action) {
    await waitFor(async()=>(await fetch(pending+slot)).ok,'startup-timeout');
    try { await action(); }
    finally { ensure((await fetch(resume+slot)).ok,'events'); }
}
export const earlyPair={Original:'{"trace":"north"}',Changed:'{"trace":"south"}'};
export const earlyDraft='{"trace":"later"';
function beforeStartup(ui,item) {
    const {c,win}=ui;
    for (const key of ['CompareBtn','ExampleBtn','ClearBtn']) {
        ensure(c(key).disabled,'initial');
        c(key).click();
    }
    ensure(!visible(c('DiffBar')) && sides.every(side=>!c(side).value),'initial');
    for (const side of sides) {
        const label=c('Open'+side),field=c(side+'File');
        ensure(label.tagName==='LABEL' && label.control===field && field.type==='file' &&
            !field.disabled && visible(label),'labels');
        let reached=false;
        field.addEventListener('click',event=>{
            reached=true;
            event.preventDefault();
        },{once:true});
        label.click();
        ensure(reached,'controls');
    }
    if (item.group==='early') {
        if (item.drop) {
            const source = c(item.first);
            const field = c(item.first+'File');
            const send = (node, value, name) => {
                const data = new win.DataTransfer();
                data.items.add(new win.File([value], name, { type:'application/json' }));
                try {
                    for (const type of ['dragover','drop']) {
                        ensure(!transferEvent(ui,node,type,data),'selection');
                    }
                } finally {
                    // The next event must not depend on a still-readable drag source.
                    data.items.clear();
                }
            };
            send(c(item.first+'Editor'),'{}','old.json');
            send(source,earlyPair[item.first],'last.json');
            send(ui.doc.body,'[]','outside.json');
            ensure(field.files.length===1 && field.files[0].name==='last.json','selection');
            ensure(!c(other(item.first)+'File').files.length,'selection');
        } else {
            pick(ui,item.first,earlyPair[item.first]);
        }
    } else if (item.group==='supersede') {
        pick(ui,'Original',earlyPair.Original);
        input(ui,c('Original'),earlyDraft);
    } else if (item.group==='fallback') {
        ui.refusals=0;
        win.Worker=class {
            constructor() {
                ui.refusals++;
                throw new win.DOMException('Unavailable','SecurityError');
            }
        };
    }
}

export async function open(frame,item,timing) {
    const route=item.page||pages[0], native=item.group==='native';
    localStorage.removeItem('phcode-language');
    const old=frame.contentDocument;
    frame.width=item.width || (item.group==='rotate' ? 1120 : item.locale ? 340 : 390);
    frame.height=850;
    const path=(native?'/outage':'')+route.path;
    frame.src=path;
    const start=performance.now();
    let last=start;
    const state=()=>{
        const doc=frame.contentDocument;
        const now=performance.now();
        timing.ms=Math.round(now-start);
        timing.gap=Math.max(timing.gap||0,Math.round(now-last));
        last=now;
        timing.state=loadState(doc,old,path,'#cmpExampleBtn:enabled');
        return timing.state;
    };
    // Native inputs work as soon as the markup arrives, including before the
    // deferred application module is released. Full readiness is checked below.
    await waitFor(()=>!['previous','destination'].includes(state()) &&
        frame.contentDocument.getElementById('cmpChangedFile'),'load-timeout');
    const doc=frame.contentDocument, win=frame.contentWindow;
    const c=id=>doc.getElementById('cmp'+id);
    const ui={win,doc,frame,c};
    if (item.hold!==undefined) await held(item.hold,async()=>{
        if (item.drop) await waitFor(()=>c('ChangedEditor')&&c('OriginalEditor')&&c('Changed')&&c('Original'),'initial');
        return beforeStartup(ui,item);
    });
    if (item.bundleHold!==undefined) await held(item.bundleHold,async()=>{
        await waitFor(()=>!c('CompareBtn').disabled,'controls');
        const greeting=c('Status').textContent.trim();
        pick(ui,'Changed','{"north":17}');
        await waitFor(()=>c('Changed').value==='{"north":17}' && !c('CompareBtn').disabled,'selection');
        ensure(greeting && c('Status').textContent.trim()===greeting,'translation');
        pick(ui,'Original','{"north":12}');
        await result(ui);
        ensure(c('Pointer').textContent.trim()==='/north','preview');
    });
    if (native) await held(1,()=>{});
    await waitFor(()=>state()==='ready','load-timeout');
    ensure(doc.documentElement.lang.toLowerCase()===route.lang.toLowerCase() &&
        doc.querySelector('link[rel=canonical]').href==='https://phcode.dev'+route.path,'page-language');
    await waitFor(()=>sides.every(side=>{
        const area=editor(ui,side);
        return visible(area) && (native?area.tagName==='TEXTAREA':area.isContentEditable);
    }),'controls');
    return ui;
}
