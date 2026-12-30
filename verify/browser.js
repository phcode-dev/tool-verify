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
        await Promise.race([runVisit(item), new Promise((_, reject) => {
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
