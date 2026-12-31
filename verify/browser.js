import { reviseAtLoad } from './entry.js';
import { firstPick } from './entry.js';
import { cases, pages } from './plan.js';
import { openPage, convert } from './controls.js';
import { journeys } from './journeys.js';
import { published, switchLanguage } from './locales.js';

async function check(item) {
    if (item.id === 'native-fields') return journeys[item.id]();
    if (item.id === 'revise-at-load') return reviseAtLoad(document.querySelector('iframe'));
    if (item.id === 'pending-picker') return firstPick(document.querySelector('iframe'));
    if (item.id === 'translated-pages') return published();
    const ui = await openPage();
    if (item.via) return convert(ui, item);
    if (item.id === 'change-language') return switchLanguage(ui);
    return journeys[item.id](ui);
}

// Visit only the first part of the published form. No module has started yet.
// The last edit may intentionally leave an empty draft.
async function immediateInput(page, filename, independent) {
    const response = await fetch(page.path);
    if (!response.ok) throw Error('initial');
    const raw = (await response.text()).split(/<main\b/i).at(1);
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
        if (independent) {
            pick('letter.docx');
            box.value = 'Apricot';
            box.dispatchEvent(new w.Event('input', { bubbles: true }));
            if (open.files[0]?.name !== 'letter.docx') throw Error('selection');
        }
        pick(filename);
        d.close();
    } finally {
        target.remove();
    }
}

async function runVisit(item) {
    if (item.id === 'revise-at-load') {
        for (const route of pages) await immediateInput(route, 'draft.htm', false);
    }
    return check(item);
}

const results = [];
for (const item of cases) {
    let timer, status = 'pass';
    try {
        if(item.id === "open-both-ways") await pendingDrop("/tools/html-to-markdown.html");
        await Promise.race([item.id === 'open-both-ways' ? compareFiles(document.querySelector('iframe')) : runVisit(item), new Promise((_, reject) => {
            timer = setTimeout(() => reject(Error('timeout')), item.id === 'cancel' ? 90000 : 30000);
        })]);
    } catch (error) {
        status = error?.name === 'CheckFailed' || error?.message === 'timeout' ? error.message : 'browser';
    } finally {
        clearTimeout(timer);
    }
    results.push({ id: item.id, status });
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
        frame.src='/tools/html-to-markdown.html';
        await wait(()=>{
            const doc=frame.contentDocument;
            return doc && doc!==previous && doc.readyState==='complete' && doc.getElementById('file');
        },'navigation');
        const doc=frame.contentDocument, win=doc.defaultView, by=id=>doc.getElementById(id);
        const field=by('file'), area=field.closest('.tool-panel');
        const shown=el=>!!el?.getClientRects().length;
        await wait(()=>!field.disabled&&!by('example').disabled&&shown(area),'initial');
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
        const initial="<h1>Harbor</h1>", replacement="<h1>Beacon</h1>";
        const sample=new win.File([initial],'port.html',{type:'text/html'});
        const next=new win.File([replacement],'town.html',{type:'text/html'});
        const bad=new win.File(['invalid\u0000data'],'invalid.html',{type:'text/html'});
        const ready=()=>by('html-source').value===initial&&!by('download').disabled;
        const rejected=()=>!by('conversion-status').classList.contains('tool-sr-live')&&!!by('conversion-status').textContent.trim();
        const retained=()=>by('html-source').value===initial;
        const replaced=()=>by('html-source').value===replacement&&!by('download').disabled;
        const readResult=expected=>{
            const value=by("markdown-result").value.trim();
            requireResult(value===expected,'preview');
            return value;
        };
        const check=()=>readResult("# Harbor");
        const checkNext=()=>readResult("# Beacon");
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
