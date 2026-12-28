import { choose, expect, tick, until, visible, visit } from './entry.js';
import { pages } from './plan.js';

const marker='Jupiter';
const entry=(content='# '+marker, name='Study.v3.md')=>({content,name});
const early=(slot,act)=>visit({slot,early:act});
const draft=(doc,text)=>{
    const area=doc.querySelector('#mdInput');
    area.value=text;
    area.dispatchEvent(new doc.defaultView.Event('input',{bubbles:true}));
};

// A clipped tab can keep its iframe laid out to preserve the reading position.
function pageVisible(get) {
    const panel=get('mdPreviewPane');
    const style=panel.ownerDocument.defaultView.getComputedStyle(panel);
    return visible(get('mdPreview')) && panel.getBoundingClientRect().height>0 &&
        style.visibility==='visible' && Number(style.opacity)>0 && !panel.inert;
}

export async function exercise(item) {
    if (item.extension) {
        const w=await visit();
        const grid=item.view==='grid';
        const source=grid ? '| Moon |\n| --- |\n| Callisto |' : '# Callisto';
        choose(w.doc,[entry(source,'Río.v4.'+item.extension)]);
        await w.ready('Callisto',grid?'td':'h1');
        const file=await w.download('Río.v4','Callisto');
        if(!w.pdf) expect(file.querySelector(grid?'td':'h1')?.textContent==='Callisto','preview');
        return;
    }
    if (item.id==='pick-before-load') {
        const w=await early(0,d=>choose(d,[entry()]));
        await w.ready(marker);
        await w.download('Study.v3',marker);
        return;
    }
    if (item.id==='choice-order') {
        for (const [slot,last] of [[1,'text'],[2,'empty'],[3,'file']]) {
            const w=await early(slot,d=>{
                if(last!=='file') choose(d,[entry()]);
                draft(d,'# Venus');
                if(last==='empty') draft(d,'');
                if(last==='file') choose(d,[entry()]);
            });
            if(last==='empty') {
                await tick(450);
                expect(w.output.disabled && !w.input.value,'reset');
                await w.edit('# Neptune');
                await w.ready('Neptune');
                await w.download('markdown','Neptune');
            } else {
                const file=last==='file', word=file?marker:'Venus';
                await w.ready(word);
                expect(w.input.value==='# '+word,'selection');
                await w.download(file?'Study.v3':'markdown',word);
            }
        }
        return;
    }
    if (item.id==='start-with-typing') {
        const w=await early(4,doc=>draft(doc,'# Europa'));
        await w.ready('Europa');
        await w.download('markdown','Europa');

        // Also edit the translated page before its localized labels arrive.
        const es=pages.find(p=>p.lang==='es'),waiting=pages[0].dictionarySlot;
        const later=await visit({page:es});
        await until(async()=> (await fetch('/waiting/'+waiting)).ok,'startup-timeout');
        try{
            await later.edit('# Europa');
            await later.ready('Europa');
        }finally{
            expect((await fetch('/resume/'+waiting)).ok,'load-timeout');
        }
        const lang=await (await fetch(pages[0].delays[waiting])).json();
        const label=lang.strings[later.pdf?'MD_PDF_RENDERED':'MD_VIEWER_RENDERED'];
        expect(!!label,'translation');
        await until(()=>later.get('mdStatus').textContent===label,'translation');
        expect(later.input.value==='# Europa'&&later.rendered().querySelector('h1').textContent==='Europa','sync');
        return;
    }
    const page=item.locale?pages.find(p=>p.lang===item.locale):item.id==='renderer-offline'?pages.find(p=>p.lang==='de'):pages[0];
    expect(page,'page-language');
    const w=await visit({page,width:item.width,options:item.options});
    const {doc,input,get,output,rendered}=w;
    if (item.locale) {
        choose(doc,[entry('# Saturn','Notices.md')]);
        await w.ready('Saturn');
        await w.download('Notices','Saturn');
        return;
    }
    if(item.width) {
        expect(doc.documentElement.scrollWidth<=doc.documentElement.clientWidth+1,'overflow');
        await w.edit('# Neptune');
        w.show(false);
        await w.ready('Neptune');
        await doc.fonts.ready;
        expect(doc.documentElement.scrollWidth<=doc.documentElement.clientWidth+1,'overflow');
        for(const id of ['mdOpenBtn','mdSampleBtn','mdClearBtn',output.id,'pdfPaper','pdfMargins']) {
            const el=get(id);
            if(!el||!visible(el))continue;
            const b=el.getBoundingClientRect();
            expect(b.width>=43.5&&b.height>=43.5&&b.left>=-1&&b.right<=item.width+1,'bounds');
        }
        return;
    }
    switch(item.id) {
    case 'new-language-route':
        await w.language('es',false);
        break;
    case 'switch-document': {
        choose(doc,[entry()]);
        await w.ready(marker);
        if(w.pdf){w.option('pdfPaper','letter');w.option('pdfMargins','wide');}
        for(const l of ['es','ar']){
            await w.language(l);
            await w.ready(marker);
            expect(input.value==='# '+marker,'active-language');
            if(w.pdf) expect(get('pdfPaper').value==='letter'&&get('pdfMargins').value==='wide','active-language');
        }
        await w.download('Study.v3',marker);
        break;
    }
    case 'switch-after-paste':
        await w.edit('# Moon');
        await w.ready('Moon');
        for(const target of ['es','ar','en']){
            await w.language(target);
            await w.ready('Moon');
            expect(input.value==='# Moon','active-language');
        }
        await w.ready('Moon');
        await w.download('markdown','Moon');
        break;
    case 'reset-title':
        choose(doc,[entry()]);
        await w.ready(marker);
        await w.edit('# Mars');
        await w.ready('Mars');
        await w.download('Study.v3','Mars');
        get('mdClearBtn').click();
        expect(!input.value&&output.disabled,'reset');
        await w.edit('# Earth');
        await w.ready('Earth');
        await w.download('markdown','Earth');
        break;
    case 'empty-render':
        await w.edit('# Star');
        await w.ready('Star');
        await w.edit('<!-- A note without visible text -->');
        await until(()=>output.disabled&&get('mdStatus').dataset.i18n==='MD_NO_VISIBLE_CONTENT','reset');
        expect(!rendered()?.querySelector('h1'),'preview');
        await w.edit('# Morning');
        await w.ready('Morning');
        break;
    case 'absent-illustration': {
        await w.edit('# Sky');
        await w.ready('Sky');
        const frame=get('mdPreview');
        expect(frame.hasAttribute('sandbox')&&!frame.sandbox.contains('allow-scripts'),'events');
        const address=doc.querySelector('link[rel=icon]').href;
        expect(new URL(address).origin===location.origin,'navigation');
        frame.contentDocument.addEventListener('error',e=>{
            if(e.target?.tagName==='IMG')e.stopImmediatePropagation();
        },true);
        await w.edit('# Constellations\n\n![Moon](/missing/mars.png)\n\n![](/missing/Star%20map.png?version=6)\n\n![Earth]('+address+')');
        await w.ready('Constellations');
        w.show(false);
        await until(()=>rendered()?.querySelectorAll('.markdown-missing-image').length===2,'preview');
        const names=Array.from(rendered().querySelectorAll('.markdown-missing-image'),el=>el.textContent);
        expect(names[0]==='Moon'&&names[1]==='Star map.png','labels');
        await until(()=>rendered()?.querySelector('img[alt=Earth]')?.naturalWidth>0,'preview');
        expect(rendered().querySelectorAll('img').length===1,'preview');
        const result=await w.download('markdown','Constellations');
        expect(result.querySelectorAll('img').length===3,'events');
        break;
    }
    case 'unreadable-name':
        await w.edit('# Clouds\n\n![](/missing/not%valid.png)');
        await until(()=>rendered()?.querySelector('.markdown-missing-image')?.textContent.includes('not%valid.png'),'preview');
        await w.ready('Clouds');
        break;
    case 'begin-empty':
        expect(!input.value&&output.disabled&&get('mdClearBtn').disabled,'initial');
        break;
    case 'revise-starter':
        get('mdSampleBtn').click();
        await until(()=>!output.disabled&&rendered()?.querySelector('h1'),'initial');
        await w.edit('# Mariner');
        await w.ready('Mariner');
        await w.download('markdown','Mariner');
        break;
    case 'empty-document':
        choose(doc,[entry()]);
        await w.ready(marker);
        get('mdClearBtn').click();
        expect(!input.value && output.disabled && get('mdClearBtn').disabled,'reset');
        await until(()=>!rendered()?.querySelector('h1'),'reset');
        break;
    case 'narrow-screen':
        await w.edit('# Orbit');
        await w.ready('Orbit');
        w.show(false);
        expect(get('mdPreviewTab').getAttribute('aria-selected')==='true'&&pageVisible(get),'layout');
        w.show(true);
        expect(get('mdSourceTab').getAttribute('aria-selected')==='true'&&visible(w.editor()),'layout');
        break;
    case 'keep-reading': {
        const text=Array.from({length:85},(_,n)=>'Orbit '+n).join('\n\n');
        await w.edit('# Orbit\n\n'+text);
        await w.ready('Orbit');
        w.show(false);
        expect(get('mdPreviewTab').getAttribute('aria-selected')==='true'&&pageVisible(get),'layout');
        const root=()=>rendered().ownerDocument.scrollingElement;
        root().scrollTop=280;
        await until(()=>root().scrollTop>230,'layout');
        w.show(true);
        expect(get('mdSourceTab').getAttribute('aria-selected')==='true'&&visible(w.editor()),'layout');
        const panel=get('mdPreviewPane');
        expect(panel.inert&&panel.getBoundingClientRect().height===0,'layout');
        await tick(100);
        w.show(false);
        await tick(160);
        expect(pageVisible(get)&&root().scrollTop>200,'layout');
        await w.edit('# Horizon\n\n'+text);
        w.show(false);
        await w.ready('Horizon');
        await tick(230);
        expect(pageVisible(get)&&root().scrollTop>200,'layout');
        break;
    }
    case 'local-only':
        await w.edit('# Orchid935');
        await w.ready('Orchid935');
        for (const storage of [localStorage,sessionStorage]) {
            expect(!Object.keys(storage).some(key=>key.includes('Orchid935')||storage.getItem(key).includes('Orchid935')),'events');
        }
        expect(get('mdInput').closest('[data-clarity-mask]')&&get('mdPreview').closest('[data-clarity-mask]'),'labels');
        break;
    case 'document-info':
        for(const p of pages) {
            const raw=await (await fetch(p.path)).text();
            const h=new DOMParser().parseFromString(raw,'text/html');
            expect(h.documentElement.lang.toLowerCase()===p.lang&&h.title&&h.querySelector('h1')&&
                h.querySelector('link[rel=canonical]')?.href==='https://phcode.dev'+p.path,'language');
            expect(h.querySelectorAll('h1').length===1&&h.querySelector('meta[name=description]')?.content,'labels');
        }
        break;
    case 'large-manuscript': {
        const lines=Array.from({length:1600},(_,i)=>'Parcel '+i).join('\n\n');
        await w.edit('# Compass\n\n'+lines+'\n\n## Sunset');
        await w.ready('Sunset','h2');
        expect(rendered().querySelectorAll('p').length===1600,'preview');
        // A populated draft that crosses the upload limit must invalidate this result.
        draft(doc,'*'.repeat(2*1024*1024+1));
        await until(()=>get('mdError').offsetHeight>0&&get('mdError').textContent.includes('2 MB'),'recovery');
        expect(output.disabled&&!rendered()?.querySelector('h2')&&get('mdPreviewShell').dataset.empty==='true','reset');
        await w.edit('# Return');
        await w.ready('Return');
        expect(!get('mdError').offsetHeight,'recovery');
        break;
    }
    default:
        return runSpecific(w,item);
    }
}

// The viewer can open a small document even if the background renderer
// is unavailable. Only this frame opts into the scheduled outage.
async function runSpecific(w,item) {
    const {doc,win,get,input,edit,ready,output,rendered,download}=w;
    const line='# Lakes';
    switch(item.id) {
    case 'read-a-file':
        choose(doc,[entry(line)]);
        await ready('Lakes');
        expect(input.value===line && get('mdFile').value==='','selection');
        expect(![...win.performance.getEntriesByType('resource')].some(r=>r.name.includes('Study.v3.md')),'events');
        break;
    case 'bad-encoding': {
        choose(doc,[entry(line)]);
        await ready('Lakes');
        choose(doc,[entry(new Uint8Array([0xc3,0x28]),'invalid.txt')]);
        await until(()=>get('mdError').offsetHeight>0,'recovery');
        expect(input.value===line,'selection');
        await ready('Lakes');
        await download('Study.v3','Lakes');
        break;
    }
    case 'drop-notes': {
        const dt=new win.DataTransfer();
        dt.items.add(new win.File([line],'Harbour.markdown',{type:'text/markdown'}));
        const event=new win.Event('drop',{cancelable:true,bubbles:true});
        Object.defineProperty(event,'dataTransfer',{value:dt});
        expect(!get('mdWorkbench').dispatchEvent(event),'events');
        await ready('Lakes');
        await download('Harbour','Lakes');
        break;
    }
    case 'unavailable-badge':
        await edit(line+'\n\n![Labels](/missing/badge.png)');
        await ready('Lakes');
        await until(()=>rendered()?.querySelector('.markdown-missing-image')?.textContent==='Labels','preview');
        break;
    case 'task-table':
        await edit(line+'\n\n- [x] **Canada**\n- [ ] Iceland\n\n| Shore |\n|---|\n| west |\n\n~~old~~');
        await ready('Lakes');
        expect(rendered().querySelectorAll('input:disabled').length===2&&
            rendered().querySelector('input').checked && rendered().querySelector('del')?.textContent==='old'&&
            rendered().querySelector('td')?.textContent==='west'&&rendered().querySelector('strong')?.textContent==='Canada','preview');
        break;
    case 'html-file':
    case 'only-document-content': {
        await edit(line+'\n\n**Alpine** and [Harbour](./index.md)\n\n<style>.colour{color:orange}</style>\n\n<form><input placeholder="First name"></form>');
        await ready('Lakes');
        const saved=await download('markdown','Alpine');
        expect(saved.querySelector('a')?.getAttribute('href')==='./index.md'&&
            saved.querySelector('strong')?.textContent==='Alpine'&&!saved.querySelector('form,body style,iframe'),'preview');
        if (item.id==='only-document-content') expect(!saved.querySelector('body script,object,embed'),'preview');
        break;
    }
    case 'read-only-html':
    case 'noninteractive':
        await edit(line+'\n\n<details><summary>Region</summary>North</details>\n\n<form><textarea>transit</textarea></form>');
        await ready('Lakes');
        expect(!rendered().querySelector('form,textarea,script,button,iframe'),'preview');
        expect(!get('mdPreview').sandbox.contains('allow-scripts'),'preview');
        if(item.id==='read-only-html')expect(rendered().querySelector('summary')?.textContent==='Region','preview');
        break;
    case 'remember-position': {
        const source=Array.from({length:118},(_,i)=>'Reservoir '+i).join('\n\n');
        await edit(line+'\n\n'+source);
        w.show(false);
        await ready('Lakes');
        const y=()=>rendered().ownerDocument.scrollingElement.scrollTop;
        rendered().ownerDocument.scrollingElement.scrollTop=240;
        await until(()=>y()>200,'layout');
        await edit('# Fjords\n\n'+source);
        w.show(false);
        await ready('Fjords');
        expect(y()>160,'layout');
        break;
    }
    case 'editor-history': {
        const control=()=>w.editor();
        await edit(line);
        await ready('Lakes');
        await tick(680);
        await edit('# Ridge\n\n'+('Cloud '.repeat(9500)));
        await ready('Ridge');
        const apple=/Mac|iPhone|iPad/.test(win.navigator.platform);
        control().dispatchEvent(new win.KeyboardEvent('keydown',{key:'z',bubbles:true,cancelable:true,
            ...(apple?{metaKey:true}:{ctrlKey:true})}));
        await ready('Lakes');
        expect(input.value===line,'events');
        break;
    }
    case 'render-source':
        await edit('# Valley\n\n## Side trails');
        await ready('Valley');
        expect(w.editor().textContent.includes('Side trails')&&rendered().querySelector('h2')?.textContent==='Side trails','preview');
        break;
    case 'readme-preview':
        await edit(line+'\n\n[Visit](./example)\n\n> One source\n\n\x60\x60\x60js\nlet count = 4;\n\x60\x60\x60');
        await ready('Lakes');
        expect(rendered().querySelector('blockquote')?.textContent.includes('One source')&&
            rendered().querySelector('pre code')?.textContent.includes('let count = 4;'),'preview');
        break;
    case 'math-notes':
        await edit('---\ntopic: Survey\n---\n\n'+line+'\n\n> [!TIP]\n> Bring :sunny:\n\nThe distance is $2x$.\n\n- [x] Read chapter\n\n## First stop');
        await ready('Lakes');
        // The public checks have no CDN. A formula must remain readable offline.
        expect(rendered().querySelector('.math-inline')?.textContent.includes('2x')&&
            rendered().querySelector('input:checked')&&rendered().querySelector('table')?.textContent.includes('Survey')&&
            rendered().querySelector('.markdown-alert-tip')?.textContent.includes('☀')&&
            rendered().querySelector('h2')?.id==='first-stop','preview');
        break;
    case 'render-large-table': {
        const rows=Array.from({length:120},(_,i)=>'| Cove '+i+' |');
        await edit(line+'\n\n| Region |\n|---|\n'+rows.join('\n'));
        await ready('Lakes');
        expect(rendered().querySelectorAll('tbody tr').length===120,'preview');
        expect(win.performance.getEntriesByType('resource').some(r=>r.name.includes('markdown-render-worker')),'events');
        break;
    }
    case 'wide-print':
    case 'print-view': {
        const columns=['Wind','---','North'].map(t=>'|'+(' '+t+' |').repeat(24)).join('\n');
        await edit(line+'\n\n<details><summary>Stops</summary>Hill</details>\n\n'+columns);
        await ready('Lakes');
        const showPage=item.id==='print-view';
        if (showPage) w.show(false);
        expect(pageVisible(get)===showPage && visible(get('mdPrintBtn')),'layout');
        const view=get('mdPreview').contentWindow;
        const initial=view.print;
        const title=doc.title;
        let observed;
        try {
            view.print=()=>{
                const table=rendered().querySelector('table');
                observed={details:rendered().querySelector('details')?.open,title:view.document.title,
                    zoom:Number(table.style.getPropertyValue('--print-zoom')),
                    styles:[...view.document.querySelectorAll('style')].map(n=>n.textContent).join(' '),
                    width:table?.getBoundingClientRect().width};
            };
            get('mdPrintBtn').click();
            await until(()=>observed,'events');
        } finally {view.print=initial;}
        expect(observed.details&&observed.title==='markdown'&&observed.width>0,'layout');
        expect(observed.zoom>0 && observed.zoom<1,'layout');
        if(showPage) expect(observed.styles.includes('@page')&&/(margin|padding):\s*16mm\s+15mm/.test(observed.styles),'layout');
        await until(()=>rendered()?.querySelector('details')?.open===false&&doc.title===title,'reset');
        expect(pageVisible(get)===showPage,'reset');
        break;
    }
    case 'renderer-offline':
        expect(doc.documentElement.lang==='de'&&pages.find(p=>p.lang==='de').workers.length===0,'initial');
        await edit(line+'\n\n**Winter**');
        await ready('Lakes');
        expect(rendered().querySelector('strong')?.textContent==='Winter','recovery');
        await download('markdown','Winter');
        break;
    default:
        throw Error('initial');
    }
}
