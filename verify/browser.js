import { cases, pages } from './plan.js';
import { welcome, basic, order, boot, messages } from './entry.js';
import { convert } from './controls.js';
import { journeys } from './journeys.js';
import { openPage, locale } from './locales.js';

const frame = document.querySelector('iframe');
const start = { 'first-selection':welcome, 'plain-fields':basic, supersede:order, unready:boot, 'slow-messages':messages };
let sample, session;
async function check(item) {
    if (start[item.id]) return start[item.id](frame);
    if (item.entry) {
        sample ??= await openPage(frame);
        return convert(sample, item);
    }
    sample = undefined;
    // Keep the navigation and clipboard tests isolated. For edits and
    // language changes exercise an existing session, including Clear.
    if (['sample','navigate','copy-refused'].includes(item.id)) {
        session = undefined;
        return journeys[item.id](await openPage(frame));
    }
    if (!session) session = await openPage(frame);
    else {
        if (session.d.documentElement.lang !== 'en') await session.language('en');
        session.click('ClearBtn');
        session.indent(2);
        frame.width = 390;
        frame.height = 850;
        if (session.val('Input') || session.val('Output') || !session.get('DownloadBtn').disabled ||
            session.get('CodeTab').getAttribute('aria-selected') !== 'true') throw Error('reset');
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
    if (item.id === 'supersede') {
        for (const route of pages) await immediateInput(route, 'draft.xml', false);
    }
    return check(item);
}

const results = [];
// The server validates the complete case list in order across all visits.
const range = document.querySelector('meta[name=range]')?.content ?? ('0,' + cases.length);
const [begin, end] = range.split(',').map(Number);
for (const item of cases.slice(begin, end)) {
    let timer, status = 'pass';
    try {
        if(item.id === "open-both-ways") await pendingDrop("/tools/xml-formatter.html");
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
    if ((begin + results.length) % 12 === 0) await fetch('/progress/' + (begin + results.length));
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
        frame.src='/tools/xml-formatter.html';
        await wait(()=>{
            const doc=frame.contentDocument;
            return doc && doc!==previous && doc.readyState==='complete' && doc.getElementById('xmlFile');
        },'navigation');
        const doc=frame.contentDocument, win=doc.defaultView, by=id=>doc.getElementById(id);
        const field=by('xmlFile'), area=field.closest('.tool-panel');
        const shown=el=>!!el?.getClientRects().length;
        await wait(()=>!field.disabled&&!by('xmlExampleBtn').disabled&&shown(area),'initial');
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
        const initial="<root><town>Harbor</town></root>", replacement="<root><town>Beacon</town></root>";
        const sample=new win.File([initial],'port.xml',{type:'application/xml'});
        const next=new win.File([replacement],'town.xml',{type:'application/xml'});
        const bad=new win.File([new Uint8Array([255,254,192])],'invalid.xml',{type:'application/xml'});
        const ready=()=>by('xmlInput').value===initial&&!by('xmlDownloadBtn').disabled;
        const rejected=()=>shown(by('xmlError'))&&!!by('xmlError').textContent.trim();
        const retained=()=>by('xmlInput').value===initial;
        const replaced=()=>by('xmlInput').value===replacement&&!by('xmlDownloadBtn').disabled;
        const readResult=expected=>{
            const value=by("xmlOutput").value.trim();
            requireResult(value===expected,'preview');
            return value;
        };
        const check=()=>readResult("<root>\n  <town>Harbor</town>\n</root>");
        const checkNext=()=>readResult("<root>\n  <town>Beacon</town>\n</root>");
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
