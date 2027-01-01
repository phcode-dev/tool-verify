import { cases } from './plan.js';
import { run } from './journeys.js';
const frame=document.querySelector('iframe');
const results = [];
const [start, end] = (document.querySelector('meta[name=range]')?.content ?? ('0,' + cases.length)).split(',').map(Number);
for (const item of cases.slice(start, end)) {
    let timer, status = 'pass';
    try {
        if(item.id === "path-equivalence") await pendingDrop("/tools/markdown-table-generator.html");
        await Promise.race([run(frame,item), new Promise((_, reject) => {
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
    if (results.length === 1 || (start + results.length) % 8 === 0 || start + results.length === end) {
        await fetch('/progress/' + (start + results.length));
    }
}
await fetch('/done', { method: 'POST', body: JSON.stringify(results) });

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
