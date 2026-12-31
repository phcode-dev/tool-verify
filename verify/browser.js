import { cases } from './plan.js';
import { run } from './journeys.js';
const frame=document.querySelector('iframe');
const results = [];
// Each case belongs to one ordered range, including the final short range.
const [begin, end] = (document.querySelector('meta[name=range]')?.content ?? ('0,' + cases.length)).split(',').map(Number);
for (const item of cases.slice(begin, end)) {
    let timer, status = 'pass';
    try {
        if(item.id === "open-both-ways") await pendingDrop("/tools/image-color-picker.html");
        await Promise.race([item.id === 'open-both-ways' ? compareFiles(document.querySelector('iframe')) : run(frame,item), new Promise((_, reject) => {
            timer = setTimeout(() => reject(Error('timeout')), 30000);
        })]);
    } catch (error) {
        status = error?.message && error.message !== 'pass' ? error.message : 'browser';
    } finally {
        clearTimeout(timer);
    }
    results.push({ id: item.id, status });
    // A failed case can leave a resource held. Report that failure before later checks wait on it.
    if (status !== 'pass') break;
    if (results.length === 1 || results.length % 8 === 0 || begin + results.length === end) {
        await fetch('/progress/' + (begin + results.length));
    }
}
await fetch('/done', { method: 'POST', body: JSON.stringify(results) });

async function compareFiles(frame) {
    const requireResult = (ok, reason='selection') => { if(!ok) throw Error(reason); };
    const pause = ms => new Promise(resolve => setTimeout(resolve,ms));
    const wait = async (test,reason='selection') => {
        const end=performance.now()+8200;
        while(!test()) {
            requireResult(performance.now()<end,reason);
            await pause(24);
        }
    };
    const outputs=[];
    for (const viaDrop of [false,true]) {
        frame.width=1024;
        frame.height=770;
        const previous=frame.contentDocument;
        frame.src='/tools/image-color-picker.html';
        await wait(()=>{
            const doc=frame.contentDocument;
            return doc && doc!==previous && doc.readyState==='complete' && doc.getElementById('imageColorFileInput');
        },'navigation');
        const doc=frame.contentDocument, win=doc.defaultView, by=id=>doc.getElementById(id);
        const field=by('imageColorFileInput'), area=field.closest('.tool-panel');
        const shown=el=>!!el?.getClientRects().length;
        await wait(()=>!field.disabled&&!by('imageColorChooseBtn').disabled&&shown(area),'initial');
        const send=(files,kind,target=area)=>{
            const transfer=new win.DataTransfer();
            for(const f of files)transfer.items.add(f);
            if(kind==='pick'){
                field.files=transfer.files;
                field.dispatchEvent(new win.Event('change',{bubbles:true}));
                return;
            }
            for(const type of ['dragover','drop']){
                const event=new win.DragEvent(type,{cancelable:true,bubbles:true,dataTransfer:transfer});
                requireResult(!target.dispatchEvent(event),'events');
            }
            transfer.items.clear();
        };
        const make=async (paint,name)=>{
            const c=doc.createElement('canvas');
            c.width=52;c.height=36;
            const surface=c.getContext('2d');
            surface.fillStyle=paint;
            surface.fillRect(0,0,52,36);
            const blob=await new Promise(resolve=>c.toBlob(resolve,'image/png'));
            return new win.File([blob],name,{type:'image/png'});
        };
        const sample=await make('#286070','port.png'), next=await make('#b03453','town.png');
        const bad=new win.File([new Uint8Array([255,254,192])],'invalid.png',{type:'image/png'});
        const pixel=()=>{
            const view=by('imageColorCanvas');
            if(by('imageColorPanel').getAttribute('aria-busy')==='true'||!view.width)return '';
            const canvas=doc.createElement('canvas');
            canvas.width=1;canvas.height=1;
            const ctx=canvas.getContext('2d');
            ctx.drawImage(view,20,18,1,1,0,0,1,1);
            return [...ctx.getImageData(0,0,1,1).data].join(',');
        };
        const ready=()=>pixel()==='40,96,112,255';
        const rejected=()=>shown(by('imageColorError'))&&!!by('imageColorError').textContent.trim();
        const retained=()=>pixel()==='40,96,112,255';
        const replaced=()=>pixel()==='176,52,83,255';
        const readResult=expected=>{
            const value=pixel();
            requireResult(value===expected,'preview');
            return value;
        };
        const check=()=>readResult("40,96,112,255");
        const checkNext=()=>readResult("176,52,83,255");
        send([sample],viaDrop?'drop':'pick');
        await wait(ready,'preview');
        const expected=await check();
        requireResult(expected!==undefined,'preview');
        send([next],'drop',doc.querySelector('h1'));
        await pause(70);
        requireResult(doc===frame.contentDocument && ready() && await check()===expected,'events');
        send([bad],'drop');
        await wait(rejected,'controls');
        requireResult(retained(),'selection');
        send([next],viaDrop?'pick':'drop');
        await wait(replaced,'preview');
        outputs.push([expected,await checkNext()]);
    }
    requireResult(JSON.stringify(outputs[0])===JSON.stringify(outputs[1]),'events');
}

// Exercise the published workspace while the browser is still parsing it.
// The real page and its file reader run separately in the same browser case.
async function pendingDrop(path) {
    const response=await fetch(path);
    if(!response.ok) throw Error('navigation');
    const markup=(await response.text()).match(/<main\b[^>]*>[\s\S]+?<\/main>/i);
    if(!markup) throw Error('initial');
    const template=document.createElement('template');
    template.innerHTML=markup[0];
    if(template.content.querySelector('script[src],link,base')) throw Error('initial');
    for(const part of template.content.querySelectorAll('img,iframe,audio,video,object,embed,source')) part.remove();
    const box=document.createElement('iframe');
    box.hidden=true;
    document.body.append(box);
    const w=box.contentWindow, d=box.contentDocument;
    try {
        d.open();
        d.write('<!doctype html><body>'+template.innerHTML);
        const pickers=[...d.querySelectorAll('input[type=file]')];
        if(!pickers.length || d.readyState!=='loading') throw Error('initial');
        for(const picker of pickers) {
            const zones=[...d.querySelectorAll('[data-drop-input]')].filter(el=>el.dataset.dropInput===picker.id);
            if(!zones.length) throw Error('controls');
            for(const zone of zones) {
                const send=(target, name)=>{
                    const bin=new w.DataTransfer();
                    bin.items.add(new w.File(['file body'],name));
                    try {
                        for(const type of ['dragover','drop']) {
                            if(target.dispatchEvent(new w.DragEvent(type,{dataTransfer:bin,bubbles:true,cancelable:true}))) throw Error('events');
                        }
                    } finally { bin.items.clear(); }
                };
                send(zone,'older.txt');
                send(zone.querySelector('textarea:not([readonly])')||zone,'recent.txt');
                send(d.body,'elsewhere.txt');
                if(picker.disabled) {
                    if(picker.files.length) throw Error('selection');
                } else {
                    if(picker.files.length!==1||picker.files[0].name!=='recent.txt'||await picker.files[0].text()!=='file body') throw Error('selection');
                    picker.value='';
                }
                if(pickers.some(p=>p.files.length)) throw Error('selection');
            }
        }
    } finally {
        d.close();
        box.remove();
    }
}
