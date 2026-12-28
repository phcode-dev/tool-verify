import { inspectPdf, takeFile } from './controls.js';
import { pages } from './plan.js';

export const expect = (condition, code = 'sync') => { if (!condition) throw Error(code); };
export const tick = (ms = 24) => new Promise(ok => setTimeout(ok, ms));
export async function until(pred, code='sync', ms=23000) {
    const start = Date.now();
    while (!await pred()) {
        expect(Date.now() - start < ms, code);
        await tick();
    }
}
export const visible = node => !!node?.getClientRects().length;

// The status read is safe to repeat. Do not repeat a release or a page action.
export async function waitForHold(slot) {
    let interrupted = false;
    await until(async () => {
        let response;
        try {
            response = await fetch('/waiting/' + slot);
        } catch (error) {
            if (!(error instanceof TypeError) || interrupted) throw Error('startup-timeout');
            interrupted = true;
            return false;
        }
        if (response.status === 409) return false;
        expect(response.status === 204, 'initial');
        return true;
    }, 'startup-timeout');
}

export async function releaseHold(slot) {
    const response = await fetch('/resume/' + slot).catch(() => null);
    expect(response?.status === 204, 'load-timeout');
}

export function choose(doc, files, ready) {
    const w = doc.defaultView, input = doc.querySelector('#mdFile');
    const label = doc.getElementById('mdOpenBtn');
    const rect = label.getBoundingClientRect();
    expect(!input.disabled && rect.width >= 43.5 && rect.height >= 43.5, 'controls');
    let opened = false;
    input.addEventListener('click', e => { e.preventDefault(); opened = true; }, { once:true });
    label.click();
    expect(opened, 'selection');
    const data = new w.DataTransfer();
    for (const {content,name,type} of files) {
        data.items.add(new w.File([content], name, {type:type || 'text/markdown'}));
    }
    input.files = data.files;
    if (ready) ready(input.files);
    input.dispatchEvent(new w.Event('change', {bubbles:true}));
}
export async function visit({ page = pages[0], width=390, early, slot, options }={}) {
    for (const k of ['phcode-language','phcode.markdownToPdf']) localStorage.removeItem(k);
    if (options) localStorage.setItem('phcode.markdownToPdf', JSON.stringify(options));
    const frame = document.createElement('iframe');
    frame.width = width;
    frame.height = 900;
    const loaded = new Promise(done => frame.addEventListener('load', done, {once:true}));
    frame.src = page.path;
    document.querySelector('iframe').replaceWith(frame);
    if (early) {
        await waitForHold(slot);
        try {
            await until(() => {
                const doc = frame.contentDocument;
                return doc?.readyState === 'interactive' && doc.getElementById('mdInput') &&
                    [...doc.querySelectorAll('link[rel=stylesheet]')].every(link => link.sheet);
            }, 'initial');
            await early(frame.contentDocument);
        } finally {
            await releaseHold(slot);
        }
    }
    await loaded;
    const win=frame.contentWindow, doc=win.document;
    const get=id=>doc.getElementById(id);
    const input=get('mdInput'), pdf=!!get('pdfSaveBtn'), output=get(pdf ? 'pdfSaveBtn' : 'mdDownloadBtn');
    const rendered=()=>get('mdPreview')?.contentDocument?.body;
    const show=source=>{
        const button=get(source ? 'mdSourceTab' : 'mdPreviewTab');
        if (visible(button)) button.click();
    };
    const editor=()=>get('mdInputCode').querySelector('.cm-content');
    expect(doc.location.pathname===page.path, 'navigation');
    await until(()=>doc.documentElement.lang.toLowerCase()===page.lang,'page-language');
    async function edit(content) {
        show(true);
        await until(()=>visible(editor()),'controls');
        const cm=editor();
        cm.focus({preventScroll:true});
        const modifier=/Mac|iPhone|iPad/.test(win.navigator.platform) ? {metaKey:true} : {ctrlKey:true};
        cm.dispatchEvent(new win.KeyboardEvent('keydown',{...modifier,key:'a',cancelable:true,bubbles:true}));
        const data=new win.DataTransfer();
        data.setData('text/plain',content);
        const event=new win.Event('paste',{bubbles:true,cancelable:true});
        Object.defineProperty(event,'clipboardData',{value:data});
        expect(!cm.dispatchEvent(event),'events');
        await until(()=>input.value===content,'sync');
    }
    async function ready(marker, selector = 'h1') {
        await until(()=>!output.disabled && rendered()?.querySelector(selector)?.textContent.includes(marker),'preview');
    }
    async function download(stem, marker) {
        const { name, file }=await takeFile(doc,output,until);
        expect(name===stem+(pdf ? '.pdf' : '.html'),'labels');
        if (pdf) {
            expect(file.type.includes('application/pdf'),'events');
            const report=await inspectPdf(file);
            if(marker) expect(report.text.includes(marker),'preview');
            return report;
        }
        expect(file.type.includes('text/html'),'events');
        const exported=new DOMParser().parseFromString(await file.text(),'text/html');
        if(marker) expect(exported.body.textContent.includes(marker),'preview');
        return exported;
    }
    function option(id,value) {
        const select=get(id);
        select.value=value;
        select.dispatchEvent(new win.Event('change',{bubbles:true}));
        expect(select.value===value,'controls');
    }
    async function language(code, active=true) {
        const menu=[...doc.querySelectorAll('.language-selector-btn')].find(visible);
        expect(menu,'language-menu');
        menu.click();
        const choice=()=>doc.querySelector('.language-selector.open :is(button[data-lang="'+code+'"],a[hreflang="'+code+'"])');
        await until(()=>visible(choice()),'language-menu');
        const option=choice();
        option.click();
        if (active) {
            await until(()=>doc.documentElement.lang.toLowerCase()===code,'switch-language');
            expect(frame.contentDocument===doc && doc.location.pathname===page.path,'navigation');
        } else {
            const next=pages.find(t=>t.lang===code);
            await until(()=>frame.contentDocument!==doc && frame.contentDocument?.readyState==='complete' &&
                frame.contentDocument?.location.pathname===next.path&&frame.contentDocument.documentElement.lang===code,'navigation');
        }
    }
    return {win,doc,frame,get,input,pdf,output,rendered,show,editor,edit,ready,download,option,language};
}
