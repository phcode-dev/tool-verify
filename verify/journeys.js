import { choose, expect, releaseHold, tick, until, visible, visit, waitForHold } from './entry.js';
import { pages } from './plan.js';

const marker='Jupiter';
const entry=(content='# '+marker, name='Study.v3.md')=>({content,name});
const early=(slot,act)=>visit({slot:slot+(Number.isInteger(pages[0].saveSlot)?1:0),early:act});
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

// Consecutive documents use the actual Clear command. Keep the
// application open and check that the last document has been released.
// Each startup, navigation and saved-settings test still gets a fresh page.
let session;
async function openDocument(item, settings = {}) {
    if (item.locale || settings.options ||
        item.id==='new-language-route') {
        session = undefined;
        return visit(settings);
    }
    const width = item.width || 390;
    if (!session) {
        const w = await visit(settings);
        session = {w, paper:w.get('pdfPaper').value};
        return w;
    }
    const {w, paper}=session;
    const {get, input, output, frame, doc, rendered}=w;
    expect(frame.contentDocument===doc && doc.location.pathname===pages[0].path,'navigation');
    if(doc.documentElement.lang!=='en') {
        expect(!!input.value,'reset');
        const keep=input.value;
        await w.language('en');
        expect(input.value===keep,'active-language');
    }
    if(input.value) {
        await until(()=>!get('mdClearBtn').disabled,'reset');
        get('mdClearBtn').click();
    }
    w.show(true);
    if(get('pdfPaper').value!==paper) w.option('pdfPaper',paper);
    if(get('pdfMargins').value!=='normal') w.option('pdfMargins','normal');
    if(!get('pdfNumbers').checked) get('pdfNumbers').click();
    await until(()=>input.value==='' && output.disabled && get('mdClearBtn').disabled &&
        get('pdfImageActions').hidden && !rendered()?.querySelector('h1,h2,p,img,table') &&
        !get('mdError').offsetHeight,'reset');
    frame.width=width;
    await until(()=>w.win.innerWidth===width,'bounds');
    expect(doc.documentElement.lang==='en' && get('pdfNumbers').checked &&
        get('pdfMargins').value==='normal' && get('pdfPaper').value===paper,'reset');
    return w;
}

export async function exercise(item) {
    if(item.id==='new-document-save') {
        const p=pages[0];
        const job=await visit({page:p,slot:0,early:doc=>choose(doc,[entry('# Marsh','Tide.md')])});
        await job.ready('Marsh');
        job.option('pdfPaper','a4');
        await job.ready('Marsh');
        const first=job.download('Tide','Marsh');
        // Keep both paths observed if an interrupted request fails first.
        const blocked=waitForHold(p.saveSlot);
        await Promise.race([blocked,first.then(()=>{throw Error('initial');})]);
        try {
            expect(job.output.disabled&&job.output.getAttribute('aria-busy')==='true','controls');
            choose(job.doc,[entry('# Arctic','River.md')]);
            await until(()=>job.rendered()?.querySelector('h1')?.textContent==='Arctic','preview');
            job.option('pdfPaper','letter');
            expect(job.output.disabled,'controls');
        } finally {
            await releaseHold(p.saveSlot);
        }
        const pdf=await first;
        expect(pageSize(pdf,'a4')&&!pdf.text.includes('Arctic'),'preview');
        await job.ready('Arctic');
        const second=await job.download('River','Arctic');
        expect(pageSize(second,'letter')&&!second.text.includes('Marsh'),'preview');
        return;
    }
    if (item.extension) {
        const w=await openDocument(item);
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
        await waitForHold(waiting);
        try{
            await later.edit('# Europa');
            await later.ready('Europa');
        }finally{
            await releaseHold(waiting);
        }
        const lang=await (await fetch(pages[0].delays[waiting])).json();
        const label=lang.strings[later.pdf?'MD_PDF_RENDERED':'MD_VIEWER_RENDERED'];
        expect(!!label,'translation');
        await until(()=>later.get('mdStatus').textContent===label,'translation');
        expect(later.input.value==='# Europa'&&later.rendered().querySelector('h1').textContent==='Europa','sync');
        return;
    }
    const page=item.locale?pages.find(p=>p.lang===item.locale):pages[0];
    expect(page,'page-language');
    if(item.id==='letter-paper'||item.id==='a4-paper'){
        const plain=await visit();
        const letters='US CA MX PH CL CO VE PR GT CR PA DO SV NI HN'.split(' ');
        // A missing or malformed browser language must start on A4.
        const language=plain.win.navigator.language;
        let territory;
        if(language){
            try { territory=new Intl.Locale(language).maximize().region; }
            catch(error){ if(!(error instanceof RangeError)) throw error; }
        }
        expect(plain.get('pdfPaper').value===(letters.includes(territory)?'letter':'a4'),'initial');
    }
    const options=item.id==='letter-paper'?{paper:'letter'}:item.id==='a4-paper'?{paper:'a4'}:item.options;
    const w=await openDocument(item, {page,width:item.width,options});
    const {doc,input,get,output,rendered}=w;
    if (item.id==='printed-labels') {
        const markup=[
            '# Orchard',
            '<span style="opacity:0"><b>Pear</b><a href="https://example.org/dim">Fruit</a></span>',
            '<p style="visibility:hidden">Plum <b style="visibility:visible">Willow</b></p>',
            '<a href="https://example.org/pale"><span style="color:transparent">Dusk</span></a>',
            '<div style="content-visibility:hidden"><span style="color:#f00">Ruby</span></div>',
            '<span style="color:red;-webkit-text-fill-color:transparent">Mist</span>',
            'Visit<a href="https://example.org/grove">Grove</a>.'
        ].join('\n\n');
        choose(doc,[entry(markup,'Grove.md')]);
        await w.ready('Orchard');
        const pdf=await w.download('Grove','Orchard');
        expect(pdf.text.includes('Willow')&&pdf.text.includes('Grove'),'preview');
        expect(!/Pear|Fruit|Plum|Dusk|Ruby|Mist/.test(pdf.text),'preview');
        expect(pdf.links.length===1&&pdf.links[0]==='https://example.org/grove','labels');
        expect(await pdf.countRed()===0,'preview');
        expect(input.value===markup,'sync');
        return;
    }
    if (item.id==='collapse-and-open') {
        await w.edit('# Orchard\n\n<details><summary>Plan</summary>Shelter <a href="https://example.org/north">North</a></details>');
        await w.ready('Orchard');
        w.show(false);
        const box=rendered().querySelector('details');
        expect(box?.open,'preview');
        for(const open of [false,true]) {
            box.querySelector('summary').click();
            expect(box.open===open,'controls');
            const pdf=await w.download('markdown','Plan');
            expect(pdf.text.includes('Shelter')===open && pdf.text.includes('North')===open,'preview');
            expect(pdf.links.length===Number(open)&&(!open||pdf.links[0]==='https://example.org/north'),'labels');
            expect(box.isConnected&&box.open===open,'sync');
        }
        return;
    }
    if (item.locale) {
        choose(doc,[entry('# Saturn','Notices.md')]);
        await w.ready('Saturn');
        await w.download('Notices','Saturn');
        const text=w.get('mdStatus').textContent;
        expect(text && !text.includes('MD_PDF_') && !text.includes('PDF downloaded.'),'translation');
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
async function rectangle(doc){
    const canvas=doc.createElement('canvas');
    canvas.width=120;
    canvas.height=72;
    const paint=canvas.getContext('2d');
    paint.fillStyle='#ff0000';
    paint.fillRect(0,0,120,72);
    return {name:'field.png',type:'image/png',content:await new Promise(done=>canvas.toBlob(done))};
}

function pageSize(report,kind){
    const [width,height]=kind==='letter'?[612,792]:[595,842];
    return report.pages>0 && report.boxes.every(([x,y])=>Math.abs(width-x)<1&&Math.abs(height-y)<1);
}

async function runSpecific(w,item){
    const {input,doc,win,output,get,editor,option,edit,ready,download,rendered}=w;
    const paper=get('pdfPaper'), margins=get('pdfMargins'), numbers=get('pdfNumbers');
    const prefix='# Lantern';
    const read=async (text=prefix)=>{
        await edit(text);
        await ready('Lantern');
    };
    // The frame body can be absent during a document swap. Keep polling for the decoded image.
    const source=()=>rendered()?.querySelector('img');
    switch(item.id){
    case 'late-illustration': {
        // Keep the preview unfinished while a warm writer takes its copy.
        await read();
        await download('markdown','Lantern');
        const uri='http://localhost:'+location.port+'/media/later.png';
        await read(prefix+'\n\n![Crane]('+uri+')');
        w.show(false);
        await until(async()=> (await fetch('/media/ready/later')).ok,'startup-timeout');
        const preview=source();
        expect(preview&&!preview.complete,'initial');
        get('mdPreview').contentDocument.addEventListener('load',e=>{
            if(e.target===preview)e.stopImmediatePropagation();
        },true);
        const saving=download('markdown','Lantern');
        try {
            await until(()=>output.disabled&&output.getAttribute('aria-busy')==='true','controls');
            await tick(500);
            expect(!preview.complete,'initial');
        } finally {
            expect((await fetch('/media/serve/later')).ok,'load-timeout');
        }
        await until(()=>preview.naturalWidth===3,'preview');
        // Detect a stall before pagination. The time to encode a page can vary.
        const [report]=await Promise.all([saving,until(()=>!output.disabled||
            get('pdfProgressMeter').hasAttribute('aria-valuenow'),'action-timeout',6500)]);
        expect(report.text.includes('Crane')&&!get('pdfImageActions').hidden,'preview');
        break;
    }
    case 'a4-paper':
    case 'letter-paper': {
        const region=item.id.split('-')[0];
        expect(!input.value && output.disabled && numbers.checked && margins.value==='normal'&&
            paper.value===region,'initial');
        await read();
        expect(pageSize(await download('markdown','Lantern'),region),'layout');
        break;
    }
    case 'print-settings': {
        await read();
        option('pdfPaper','letter');
        option('pdfMargins','wide');
        numbers.click();
        w.show(false);
        const saved=JSON.parse(localStorage.getItem('phcode.markdownToPdf'));
        expect(saved.paper==='letter'&&saved.margin==='wide'&&saved.numbers===false,'events');
        expect(get('pdfCaption').textContent.includes('Letter')&&get('pdfCaption').textContent.includes('Wide'),'labels');
        expect(rendered().ownerDocument.querySelector('style')&&input.value===prefix,'preview');
        expect(pageSize(await download('markdown','Lantern'),'letter'),'layout');
        break;
    }
    case 'visible-progress': {
        await read(prefix+'\n\n<!-- pagebreak -->\n\n# Echo\n\n<!-- pagebreak -->\n\n# Farm');
        const meter=get('pdfProgressMeter'), progress=get('pdfProgress');
        const changes=[];
        const observer=new win.MutationObserver(()=>{
            if(!progress.hidden)changes.push([output.disabled,output.getAttribute('aria-busy'),meter.getAttribute('aria-valuenow')]);
        });
        observer.observe(progress,{attributes:true,subtree:true,childList:true});
        let file;
        try{file=await download('markdown','Farm');}finally{observer.disconnect();}
        expect(changes.length>=2&&changes.some(([busy,flag,now])=>busy&&flag==='true'&&Number(now)>0)&&
            progress.hidden&&!output.disabled&&file.pages===3,'events');
        break;
    }
    case 'size-and-export': {
        await read();
        for (const size of ['letter','a4']) {
            option('pdfPaper',size);
            const saved=await download('markdown','Lantern');
            expect(saved.pages===1 && pageSize(saved,size),'layout');
        }
        break;
    }
    case 'manual-break': {
        await read(prefix+'\n\n<!-- pagebreak -->\n\n# Tide\n\n\\newpage\n\n# Marlin');
        const report=await download('markdown','Tide');
        expect(report.pages===3 && report.text.includes('Lantern') && report.text.includes('Marlin'),'preview');
        break;
    }
    case 'translation-content': {
        const languages=pages[0].dictionaries;
        const dict=async path=>(await (await fetch(path)).json()).strings;
        const english=await dict(languages.find(p=>p.endsWith('/en.json')));
        const examples=Object.keys(english).filter(k=>k.startsWith('TOOL_')&&english[k].includes('<code>'));
        const snippets=html=>[...new DOMParser().parseFromString(html,'text/html').querySelectorAll('code')].map(el=>el.textContent.trim());
        expect(languages.length>=37&&examples.some(k=>snippets(english[k]).includes('[TOC]')),'labels');
        for(let from=0;from<languages.length;from+=5){
            const segment=await Promise.all(languages.slice(from,from+5).map(dict));
            for(const strings of segment)for(const key of examples){
                const reference=snippets(english[key]),observed=snippets(strings[key]);
                expect(observed.length===reference.length && observed.every(Boolean),'translation');
                if(reference.includes('[TOC]')) expect(observed.includes('[TOC]'),'translation');
            }
        }
        for(const page of pages){
            const raw=await (await fetch(page.path)).text();
            const parsed=new DOMParser().parseFromString(raw,'text/html');
            const save=parsed.querySelector('#pdfSaveBtn').textContent.trim();
            const caption=parsed.querySelector('#pdfHelp').textContent.trim();
            expect(save.includes('PDF')&&!/\bMD_/.test(save)&&caption.length>=18,'translation');
            if(page.lang!=='en')expect(save!==output.textContent.trim()&&caption!==get('pdfHelp').textContent.trim(),'translation');
        }
        break;
    }
    case 'open-a-document':
        choose(doc,[entry(prefix,'envelope.txt')]);
        await ready('Lantern');
        expect(input.value===prefix&&get('mdFile').value===''&&!output.disabled,'selection');
        await download('envelope','Lantern');
        break;
    case 'noninteractive':
        await read(prefix+'\n\n<form><input value="skies"></form>\n\n<iframe></iframe>');
        expect(!rendered().querySelector('form,iframe,script,input')&&!get('mdPreview').sandbox.contains('allow-scripts'),'preview');
        await download('markdown','Lantern');
        break;
    case 'queued-edit':
    case 'busy-render': {
        await read();
        const target='# Orchid'+(item.id==='busy-render'?'\n\n'+('Sand dune\n\n'.repeat(400)):'');
        const task=edit(target);
        await until(()=>output.disabled,'controls');
        await task;
        await ready('Orchid');
        expect(!rendered().textContent.includes('Lantern')&&input.value===target,'sync');
        if(item.id==='queued-edit')await download('markdown','Orchid');
        break;
    }
    case 'slow-file': {
        await read();
        let open;
        const gate=new Promise(resolve=>{open=resolve;});
        let reading=false;
        choose(doc,[entry('# Grove')],files=>{
            const f=files[0],read=f.arrayBuffer.bind(f);
            f.arrayBuffer=async()=>{reading=true;await gate;return read();};
        });
        try{
            await until(()=>reading,'events');
            await edit('# Firefly');
            await ready('Firefly');
        }finally{open();}
        await tick(310);
        expect(input.value==='# Firefly'&&!rendered().textContent.includes('Grove'),'selection');
        await download('markdown','Firefly');
        break;
    }
    case 'packaged-picture':
    case 'add-picture':
    case 'picture-alone': {
        const image=await rectangle(doc);
        const body=prefix+'\n\n![Beacon](./icons/field.png)';
        if(item.id==='packaged-picture')choose(doc,[entry(body),image]);
        if(item.id==='add-picture'){
            await read(body);
            expect(rendered().querySelector('.markdown-missing-image')?.textContent==='Beacon','preview');
            choose(doc,[image]);
        }
        if(item.id==='picture-alone') choose(doc,[image]);
        await until(()=>source()?.naturalWidth===120&&!output.disabled,'preview');
        const alone=item.id==='picture-alone';
        const result=await download(item.id==='packaged-picture'?'Study.v3':'markdown',alone?null:'Lantern');
        expect((await result.countRed())>300&&result.pages===1,'preview');
        if(!alone) {
            choose(doc,[entry('# Twilight\n\n![New image](field.png)','Fresh.mkd')]);
            await ready('Twilight');
            expect(!source()&&rendered().querySelector('.markdown-missing-image')?.textContent==='New image','reset');
            const fresh=await download('Fresh','Twilight');
            expect((await fresh.countRed())===0,'reset');
        }
        break;
    }
    case 'repeat-path': {
        const file=await rectangle(doc);
        const text=prefix+'\n\n![East](east/field.png)\n\n![West](west/field.png)';
        choose(doc,[entry(text),file]);
        await ready('Lantern');
        const missing=rendered().querySelectorAll('.markdown-missing-image');
        expect(!source()&&missing.length===2&&missing[0].textContent==='East'&&missing[1].textContent==='West','preview');
        const result=await download('Study.v3','Lantern');
        expect(!(await result.countRed())&&result.text.includes('West')&&result.text.includes('East'),'preview');
        break;
    }
    case 'missing-picture': {
        await read(prefix+'\n\n![Driftwood]('+location.origin+'/unavailable/wood.png)');
        const result=await download('markdown','Lantern');
        expect(result.text.includes('Driftwood')&&get('mdStatus').textContent.includes('Driftwood')&&get('pdfImageActions').hidden,'preview');
        break;
    }
    case 'hidden-filename': {
        const blob=await rectangle(doc);
        const url=win.URL.createObjectURL(blob.content);
        try{
            await read(prefix+'\n\n![Beacon]('+url+')');
            await until(()=>source()?.naturalWidth===120,'preview');
            const stable=source();
            win.URL.revokeObjectURL(url);
            const result=await download('markdown','Lantern');
            expect((await result.countRed())>300&&!result.text.includes('Beacon')&&source()===stable,'preview');
        }finally{win.URL.revokeObjectURL(url);}
        break;
    }
    case 'original-pixels': {
        const uri=location.origin+'/media/current.svg';
        await read(prefix+'\n\n![Beacon]('+uri+')');
        // One of the size pairs can reflect CSS zoom. Require the full
        // intrinsic size or full layout plus decoded dimensions at that scale.
        const decoded=img=>{
            if (!img?.complete)return false;
            if (img.naturalWidth===120&&img.naturalHeight===72)return true;
            const zoom=Number(img.ownerDocument.documentElement.style.zoom);
            return zoom>0 && zoom<1 && img.width===120 && img.height===72 &&
                Math.abs(img.naturalWidth-120*zoom)<1 && Math.abs(img.naturalHeight-72*zoom)<1;
        };
        await until(()=>decoded(source()),'preview');
        const stable=source();
        expect((await fetch('/media/replace')).ok,'events');
        const replacement=await fetch(uri);
        expect((await replacement.text()).includes('fill="blue"'),'initial');
        const result=await download('markdown','Lantern');
        expect((await result.countRed())>300&&stable===source()&&decoded(stable),'preview');
        break;
    }
    case 'refused-picture':
    case 'slow-picture':
    case 'printing-again':
    case 'new-document': {
        const pending=item.id==='slow-picture'||item.id==='new-document';
        const name={'slow-picture':'later','new-document':'another','printing-again':'receipt','refused-picture':'remote'}[item.id];
        const uri='http://localhost:'+location.port+'/media/'+name+'.png';
        await read(prefix+'\n\n![Ribbon]('+uri+')');
        w.show(false);
        if(pending) {
            await until(async()=> (await fetch('/media/ready/'+name)).ok,'startup-timeout');
            expect(source()&&!source().complete,'initial');
        }else await until(()=>source()?.naturalWidth===3,'preview');
        const action=download('markdown','Lantern');
        if(pending) {
            try{
                expect(output.disabled&&output.getAttribute('aria-busy')==='true','controls');
                if(item.id==='new-document'){
                    await edit('# Birch');
                    await until(()=>rendered()?.querySelector('h1')?.textContent==='Birch','preview');
                }
            }finally{expect((await fetch('/media/serve/'+name)).ok,'load-timeout');}
        }
        const file=await action;
        if(item.id==='new-document'){
            await ready('Birch');
            expect(!file.text.includes('Birch')&&get('pdfImageActions').hidden,'reset');
            const next=await download('markdown','Birch');
            expect(!next.text.includes('Lantern'),'preview');
            break;
        }
        expect(source()?.naturalWidth===3 && file.text.includes('Ribbon') && !get('pdfImageActions').hidden,'preview');
        if(item.id==='printing-again'){
            const printing=get('pdfPrintImages'),frame=get('mdPreview').contentWindow;
            const print=frame.print;
            let attempts=0;
            try{
                frame.print=()=>{attempts++;if(attempts===1)throw Error('dialog unavailable');};
                printing.click();
                await until(()=>attempts===1&&!printing.disabled&&get('mdError').offsetHeight>0,'recovery');
                printing.click();
                await until(()=>attempts===2&&!printing.disabled&&!get('mdError').offsetHeight,'recovery');
            }finally{frame.print=print;}
            await edit('# Cedar');
            await ready('Cedar');
            expect(get('pdfImageActions').hidden,'reset');
        }
        if(item.id==='refused-picture'){
            const local=await rectangle(doc);
            choose(doc,[{...local,name:'remote.png'}]);
            await until(()=>source()?.naturalWidth===120&&!output.disabled,'recovery');
            const retry=await download('markdown','Lantern');
            expect((await retry.countRed())>300&&get('pdfImageActions').hidden,'preview');
        }
        break;
    }
    default: throw Error('initial');
    }
}
