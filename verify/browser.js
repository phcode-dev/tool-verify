import { cases, pages } from './plan.js';
import { welcome, basic, order, boot } from './entry.js';
import { convert } from './controls.js';
import { journeys } from './journeys.js';
import { openPage, locale, help } from './locales.js';

const frame = document.querySelector('iframe');
const start = { 'welcome-file':welcome, 'plain-input':basic, 'edit-order':order, 'early-actions':boot, 'help-and-files':help };
let sample, session;
async function check(item) {
    if (start[item.id]) {
        session = undefined;
        return start[item.id](frame);
    }
    if (item.entry) {
        sample ??= await openPage(frame);
        return convert(sample, item);
    }
    sample = undefined;
    // A fresh page is essential for navigation, permissions and counting
    // events. Use the visitor's Clear action for repeated conversions.
    if (['clean-navigation','copy-declined','data-boundary'].includes(item.id)) {
        session = undefined;
        return journeys[item.id](await openPage(frame));
    }
    if (!session) session = await openPage(frame);
    else {
        if (session.d.documentElement.lang !== 'en') await session.language('en');
        session.click('ClearBtn');
        session.select('Delimiter',',');
        frame.width = 390;
        frame.height = 850;
        if (session.val('Input') || session.val('Output') || !session.get('DownloadBtn').disabled ||
            !session.get('CopyBtn').disabled || session.rows().length) throw Error('reset');
    }
    if (item.code) return locale(session, item.code);
    return journeys[item.id](session);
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
    if (item.id === 'edit-order') {
        for (const route of pages) await immediateInput(route, 'draft.json', false);
    }
    return check(item);
}

const results = [];
for (const item of cases) {
    let timer, status = 'pass';
    try {
        if(item.id === "open-both-ways") await pendingDrop("/tools/json-to-csv.html");
        await Promise.race([item.id === 'open-both-ways' ? compareFiles(document.querySelector('iframe')) : runVisit(item), new Promise((_, reject) => {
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
    if (results.length % 12 === 0) await fetch('/progress/' + results.length);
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
        frame.src='/tools/json-to-csv.html';
        await wait(()=>{
            const doc=frame.contentDocument;
            return doc && doc!==previous && doc.readyState==='complete' && doc.getElementById('cjFile');
        },'navigation');
        const doc=frame.contentDocument, win=doc.defaultView, by=id=>doc.getElementById(id);
        const field=by('cjFile'), area=field.closest('.tool-panel');
        const shown=el=>!!el?.getClientRects().length;
        await wait(()=>!field.disabled&&!by('cjExampleBtn').disabled&&shown(area),'initial');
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
        const initial="[{\"Town\":\"Harbor\",\"Path\":\"South\"}]", replacement="[{\"Town\":\"Beacon\",\"Path\":\"South\"}]";
        const sample=new win.File([initial],'port.json',{type:'application/json'});
        const next=new win.File([replacement],'town.json',{type:'application/json'});
        const bad=new win.File(['invalid\u0000data'],'invalid.json',{type:'application/json'});
        const ready=()=>by('cjInput').value===initial&&!by('cjDownloadBtn').disabled;
        const rejected=()=>shown(by('cjError'))&&!!by('cjError').textContent.trim();
        const retained=()=>by('cjInput').value===initial;
        const replaced=()=>by('cjInput').value===replacement&&!by('cjDownloadBtn').disabled;
        const readResult=async expected=>{
            const grid=by('cjTable');
            requireResult(shown(grid),'layout');
            const cells=[...grid.rows].map((row,i)=>{
                requireResult(row.cells.length===3 && row.cells[0].textContent===(i===0?'#':String(i)),'labels');
                return [...row.cells].slice(1).map(c=>c.textContent).join(',');
            }).join('\n');
            requireResult(cells===expected,'preview');
            let blob,filename;
            const create=win.URL.createObjectURL, press=win.HTMLAnchorElement.prototype.click;
            try {
                const urls=new Map();
                win.URL.createObjectURL=function(file) {
                    const url=create.call(win.URL,file);
                    urls.set(url,file);
                    return url;
                };
                win.HTMLAnchorElement.prototype.click=function() {
                    if(this.download){filename=this.download;blob=urls.get(this.href);}
                };
                by('cjDownloadBtn').click();
            } finally {
                win.URL.createObjectURL=create;
                win.HTMLAnchorElement.prototype.click=press;
            }
            requireResult(blob && filename===(expected.includes('Harbor')?'port.csv':'town.csv'),'labels');
            const bytes=new Uint8Array(await blob.arrayBuffer());
            const goal=new TextEncoder().encode(expected.replace('\n','\r\n'));
            requireResult(bytes.length===goal.length && bytes.every((n,i)=>n===goal[i]),'download-state');
            return cells;
        };
        const check=()=>readResult("Town,Path\nHarbor,South");
        const checkNext=()=>readResult("Town,Path\nBeacon,South");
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
