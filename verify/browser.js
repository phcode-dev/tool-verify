import {pages,cases} from './plan.js';
import {until, requireThat} from './controls.js';
import {firstAction,visit,waitSlot,release} from './entry.js';
import {exercise} from './journeys.js';
import {inspect,change} from './locales.js';

const frame=document.querySelector('iframe');
let loaded;

async function guide() {
    const route=pages.find(p=>p.lang==='de');
    const page=await visit(frame,route,async ui=>{
        await waitSlot(5);
        try {
            await until(()=>!ui.get('pngExample').disabled,'controls');
            for (const row of ui.doc.querySelectorAll('main .tool-guide-row')) {
                const toggle=row.querySelector('.tool-accordion-toggle');
                if(row.querySelectorAll('details:not([open])').length===0) toggle.click();
                toggle.click();
                await until(()=>!row.querySelector('details:not([open])'),'controls');
            }
        } finally {await release(5);}
    });
    const d=await (await fetch('/strings/translated/pages/tools/html-to-png/de.json')).json();
    const toggles=[...page.doc.querySelectorAll('main .tool-accordion-toggle')];
    requireThat(toggles.length===2,'controls');
    await until(()=>toggles.every(t=>t.title===d.strings.PRICING_FAQ_COLLAPSE_ALL && t.getAttribute('aria-label')===t.title),'labels');
    await exercise(page,{id:'help-groups'});
}

async function runVisit(item) {
    if (item.order) {
        if(item.order==='ft')for (const p of pages)await immediateInput(p,'evening.html');
        const early=await firstAction(frame,item);
        if(!item.slot){
            requireThat(!early.input.hidden && !early.doc.querySelector('#pngCode .cm-content'),'controls');
            early.type('<div style="height:30px;background:#b44723"></div>');
            await early.png('Evening.png',720,240,[[7,18,180,71,35]]);
        }
        return;
    }
    if (item.id==='help-groups')return guide();
    if (item.id==='layout-trip') {
        for(const route of pages) {
            const app=await visit(frame,route);
            await until(()=>app.doc.querySelector('#pngCode .cm-content'));
            await exercise(app,item);
        }
        loaded=null;
        return;
    }
    if(!loaded||loaded.frame.contentDocument!==loaded.doc){
        loaded=await visit(frame);
        await until(()=>loaded.doc.querySelector('#pngCode .cm-content'));
    }
    if(!loaded.get('pngClear').disabled)loaded.click('pngClear');
    requireThat(!loaded.input.value && !loaded.name.textContent && loaded.save.disabled && loaded.image.hidden);
    if(loaded.get('pngWidth').value!=='720')loaded.measure('Width',720);
    if(loaded.get('pngHeight').value!=='240')loaded.measure('Height',240);
    frame.width=390; frame.height=844;
    await exercise(loaded,item);
    if(item.languages) {
        loaded.load('<nav style="height:45px;background:#218451"></nav>','Morning.htm');
        loaded.click('pngPhone');
        await loaded.png('Morning.png',360,240,[[22,26,33,132,81]]);
        for(const code of item.languages)await inspect(loaded,code);
        await change(loaded,'en');
        await loaded.png('Morning.png',360,240,[[22,26,33,132,81]]);
    }
}
// Visit only the first part of the published form. No module has started yet.
// The last edit may intentionally leave an empty draft.
async function immediateInput(page, filename) {
    const response = await fetch(page.path);
    if (!response.ok) throw Error('initial');
    const source = await response.text();
    const rawTitle = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(source)?.[1];
    if (!rawTitle) throw Error('labels');
    const title = new DOMParser().parseFromString('<title>'+rawTitle+'</title>', 'text/html').title;
    if (Array.from(title).length > 70 || !title.includes('HTML') || !title.endsWith('| Phoenix Code')) throw Error('labels');
    const raw = source.split(/<main\b/i).at(1);
    const file = /<input\b[^>]*\btype="file"[^>]*>/i.exec(raw);
    const draft = /<textarea\b(?![^>]*\breadonly\b)[^>]*>[\s\S]*?<\/textarea>/i.exec(raw);
    if (!draft || !file) throw Error('controls');
    const last = token => token.index + token[0].length;
    const fragment = raw.slice(Math.min(draft.index, file.index), Math.max(last(draft), last(file)));
    if (/<(?:img|iframe|object|embed|link)\b|<script[^>]*\bsrc=/i.test(fragment)) throw Error('initial');
    const target = document.createElement('iframe');
    target.hidden = true;
    document.body.append(target);
    try {
        const d = target.contentDocument, w = target.contentWindow;
        d.open();
        d.write('<!doctype html><body>' + fragment);
        const box = d.querySelector('textarea:not([readonly])');
        const open = d.querySelector('input[type=file]');
        const pick = name => {
            const selection = new w.DataTransfer();
            selection.items.add(new w.File(['Orange'], name));
            open.files = selection.files;
            open.dispatchEvent(new w.Event('change', { bubbles: true }));
            if (open.files[0]?.name !== name) throw Error('selection');
        };
        box.value = 'Apple';
        for (const value of ['Pear', '']) {
            pick(filename);
            box.value = value;
            box.dispatchEvent(new w.Event('input', { bubbles: true }));
            if (open.files.length || box.value !== value) throw Error('selection');
        }
        pick(filename);
        d.close();
    } finally {
        target.remove();
    }
}

const results = [];
const [start,end]=(document.querySelector('meta[name=range]')?.content??('0,'+cases.length)).split(',').map(Number);
for (const item of cases.slice(start,end)) {
    let timer, status = 'pass';
    try {
        if(item.id === "open-both-ways") await pendingDrop("/tools/html-to-png.html");
        await Promise.race([item.id === 'open-both-ways' ? compareFiles(document.querySelector('iframe')) : runVisit(item), new Promise((_, reject) => {
            timer = setTimeout(() => reject(Error('timeout')), 30000);
        })]);
    } catch (error) {
        status = error?.message && error.message !== 'pass' ? error.message : 'browser';
    } finally {
        clearTimeout(timer);
    }
    results.push({ id: item.id, status });
    void fetch('/progress/' + (start+results.length)).catch(() => {});
    // A failed case can leave a resource held. Report that failure before later checks wait on it.
    if (status !== 'pass') break;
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
        frame.src='/tools/html-to-png.html';
        await wait(()=>{
            const doc=frame.contentDocument;
            return doc && doc!==previous && doc.readyState==='complete' && doc.getElementById('pngFile');
        },'navigation');
        const doc=frame.contentDocument, win=doc.defaultView, by=id=>doc.getElementById(id);
        const field=by('pngFile'), area=field.closest('.tool-panel');
        const shown=el=>!!el?.getClientRects().length;
        await wait(()=>!field.disabled&&!by('pngExample').disabled&&shown(area),'initial');
        const surface=()=>area.querySelector('.cm-content[contenteditable="true"]');
        await wait(()=>shown(surface()),'initial');
        const send=(files,kind,target=surface())=>{
            if(kind!=='pick')requireResult(shown(target),'controls');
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
        const initial="<style>body{background:#286070}</style><p>Harbor</p>", replacement="<style>body{background:#b03453}</style><p>Beacon</p>";
        const sample=new win.File([initial],'port.html',{type:'text/html'});
        const next=new win.File([replacement],'town.html',{type:'text/html'});
        const bad=new win.File(['invalid\u0000data'],'invalid.html',{type:'text/html'});
        const pixel=()=>{
            const view=by('pngImage');
            if(!view.naturalWidth||!view.complete||view.hidden)return '';
            const canvas=doc.createElement('canvas');
            canvas.width=1;canvas.height=1;
            const ctx=canvas.getContext('2d');
            ctx.drawImage(view,128,130,1,1,0,0,1,1);
            return [...ctx.getImageData(0,0,1,1).data].join(',');
        };
        const ready=()=>by('pngSource').value===initial&&!by('pngDownload').disabled&&pixel()!=='';
        const rejected=()=>by('pngStatus').classList.contains('png-warning');
        const retained=()=>by('pngSource').value===initial;
        const replaced=()=>by('pngSource').value===replacement&&!by('pngDownload').disabled&&pixel()!=='';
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
        await pause(70);
        requireResult(retained(),'selection');
        send([next],viaDrop?'pick':'drop');
        await wait(replaced,'preview');
        await pause(70);
        requireResult(replaced(),'selection');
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
