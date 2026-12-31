import { firstPick } from './entry.js';
import { cases } from './plan.js';
import { calculate } from './controls.js';
import { journeys } from './journeys.js';
import { openPage, locale } from './locales.js';

const frame = document.querySelector('iframe');
let samples;
async function check(item) {
    if (item.copy) return checkDelayedCopy(frame, item);
    if (item.id === 'pending-picker') return firstPick(document.querySelector('iframe'));
    if (item.scale) {
        samples ??= await openPage(frame);
        return calculate(samples, item.scale);
    }
    const ui = await openPage(frame);
    if (item.code) return locale(ui, item.code);
    return journeys[item.id](ui);
}

const results = [];
// Keep one ordered result per case across the independent Safari visits.
const [begin, end] = (document.querySelector('meta[name=range]')?.content ?? ('0,' + cases.length)).split(',').map(Number);
for (const item of cases.slice(begin, end)) {
    let timer, status = 'pass';
    try {
        if(item.id === "open-both-ways") await pendingDrop("/tools/aspect-ratio-calculator.html");
        await Promise.race([item.id === 'open-both-ways' ? compareFiles(document.querySelector('iframe')) : check(item), new Promise((_, reject) => {
            timer = setTimeout(() => reject(Error('timeout')), 30000);
        })]);
    } catch (error) {
        status = error?.message && error.message !== 'pass' ? error.message : 'browser';
    } finally {
        clearTimeout(timer);
    }
    results.push({ id: item.id, status });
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
        frame.src='/tools/aspect-ratio-calculator.html';
        await wait(()=>{
            const doc=frame.contentDocument;
            return doc && doc!==previous && doc.readyState==='complete' && doc.getElementById('ratioFile');
        },'navigation');
        const doc=frame.contentDocument, win=doc.defaultView, by=id=>doc.getElementById(id);
        const field=by('ratioFile'), area=field.closest('.tool-panel');
        const shown=el=>!!el?.getClientRects().length;
        await wait(()=>!field.disabled&&!by('ratioOpen').disabled&&shown(area),'initial');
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
        const photo=by('ratioImage');
        const make=async (width,height,color)=>{
            const canvas=doc.createElement('canvas');
            canvas.width=width;
            canvas.height=height;
            const context=canvas.getContext('2d');
            context.fillStyle=color;
            context.fillRect(0,0,width,height);
            const blob=await new Promise(done=>canvas.toBlob(done));
            return new win.File([blob],'sample.png',{type:'image/png'});
        };
        const sample=await make(156,84,'#285d61'),next=await make(48,72,'#ea8c56');
        const bad=new win.File([new Uint8Array([255,254,192])],'invalid.png',{type:'image/png'});
        const visible=(w,h)=>!photo.hidden&&photo.complete&&photo.naturalWidth===w&&photo.naturalHeight===h&&
            +by('ratioWidth').value===w&&+by('ratioHeight').value===h;
        const ready=()=>visible(156,84);
        const retained=ready;
        const rejected=()=>!!by('ratioError').textContent.trim();
        const replaced=()=>visible(48,72);
        const check=()=>{
            const s=doc.createElement('canvas');
            const c=s.getContext('2d');
            c.drawImage(photo,0,0);
            const pixel=[...c.getImageData(6,6,1,1).data].join(',');
            requireResult(pixel===(ready()?'40,93,97,255':'234,140,86,255'),'preview');
            return pixel;
        };
        const checkNext=check;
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

import { waitForHold } from './navigation.js';

async function checkDelayedCopy(frame, item) {
    const { path, slot, button, expected, result, status, message, input, value } = item.copy;
    const verify = (condition, code) => { if (!condition) throw Error(code); };
    async function wait(t) {
        const end = Date.now() + 8200;
        while (!t()) {
            verify(Date.now() < end, 'initial');
            await new Promise(done => setTimeout(done, 25));
        }
    }
    localStorage.removeItem('phcode-language');
    const old = frame.contentDocument;
    frame.width = 420;
    frame.height = 800;
    frame.src = path;
    await waitForHold(slot, 12300);
    let updated = false, doc, matches;
    try {
        await wait(() => frame.contentDocument !== old && frame.contentDocument?.location.pathname === path &&
            frame.contentDocument?.getElementById(button)?.disabled === false);
        doc = frame.contentDocument;
        const win = doc.defaultView, get = id => doc.getElementById(id);
        win.addEventListener('languagechange', () => { updated = true; }, { once:true });
        let tries = 0;
        Object.defineProperty(win.navigator, 'clipboard', { configurable:true, value: {
            async writeText(text) {
                if (text === expected) tries++;
                throw Error('denied');
            }
        }});
        const command = doc.execCommand?.bind(doc);
        doc.execCommand = verb => verb === 'copy' ? false : command?.(verb);
        get(input).value = value;
        get(input).dispatchEvent(new win.Event('input', {bubbles:true}));
        await wait(() => get(result).textContent === expected);
        get(button).click();
        matches = () => tries === 1 && get(input).value === value && get(result).textContent === expected &&
            String(win.getSelection()) === expected && get(status).textContent.trim() &&
            get(status).textContent.trim() === get(message).textContent.trim();
        await wait(matches);
        verify(!updated, 'initial');
    } finally {
        verify((await fetch('/resume/' + slot)).status === 204, 'navigation');
    }
    await wait(() => updated);
    await new Promise(done => setTimeout(done, 60));
    verify(frame.contentDocument === doc && matches(), 'selection');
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
