import { requireThat, sheets, photoSheet, unpack, readPdf } from './controls.js';
import { start, visible, until, layout, equal, held, release } from './entry.js';
import { pages } from './plan.js';

function noDownload(app) {
    requireThat(!visible(app.get('Download')) && !app.get('Download').hasAttribute('href'),'reset');
}
async function save(app,name) {
    await app.ready();
    app.click('Submit');
    return app.output(name);
}
async function retained(app,name,details){
    const first=await app.output(name), url=app.get('Download').href, data=details();
    for(const code of ['de','ar']){
        await app.language(code);
        equal(details(),data,'active-language');
        requireThat(app.get('Download').href===url,'active-language');
        const after=await app.output(name);
        requireThat(first.length===after.length && first.every((b,i)=>after[i]===b),'active-language');
    }
}
async function fit(app) {
    for (const [width,height] of [[680,320],[320,680],[390,844]]){
        app.frame.width=width;
        app.frame.height=height;
        await app.doc.fonts.ready;
        await layout();
        requireThat(app.doc.documentElement.scrollWidth<=width+1,'overflow');
        for(const key of ['Choose','Clear','Download']){
            const el=app.get(key);
            requireThat(visible(el),'controls');
            const r=el.getBoundingClientRect();
            requireThat(r.width>=43.99 && r.height>=43.99 && r.left>=-1 && r.right<=width+1,'bounds');
        }
    }
}
async function cancelLoad(app) {
    app.click('Example');
    try{
        await held(0);
        app.click('Stop');
    }finally{await release(0);}
    await until(()=>!app.get('Example').disabled && visible(app.get('Example')),'recovery');
    noDownload(app);
}
const widths=async bytes=>(await readPdf(bytes)).boxes.map(a=>a[0]);

async function verifyLanguages() {
    const prefix='/strings/translated/';
    async function json(file){
        const r=await fetch(prefix+file+'.json');
        requireThat(r.ok,'language');
        return r.json();
    }
    const {availableLanguages}=await json('languages');
    const root='pages/tools/split-pdf/';
    const baseline=(await json(root+'en')).strings;
    const variables=s=>Array.from(s.matchAll(/\{[A-Za-z]+\}/g),m=>m[0]).sort();
    const numbers=s=>s.replace(/[۰-۹٠-٩]/g,d=>String(d.charCodeAt(0)&15));
    requireThat(availableLanguages.length===37,'language');
    for(const {code,dir} of availableLanguages){
        const dict=await json(root+code);
        requireThat(dict.dir===dir,'language');
        for(const k of Object.keys(baseline).filter(key=>key.startsWith('SPDF_'))){
            requireThat(!!dict.strings[k]?.trim(),'translation');
            equal(variables(dict.strings[k]),variables(baseline[k]),'translation');
        }
        const limits=numbers(dict.strings.SPDF_LIMITS);
        requireThat(limits.includes('200')&&limits.includes('50')&&numbers(dict.strings.SPDF_GUIDE_SUPPORT_BODY).includes('128')&&
            dict.strings.SPDF_ERR_RANGE.includes('1-3, 5'),'translation');
    }
}
async function checkArchive(bytes, expected) {
    const items=await unpack(bytes);
    equal([...items.keys()].sort(), Object.keys(expected).sort());
    for (const [name,w] of Object.entries(expected)) equal(await widths(items.get(name)),w);
}
export async function run(frame,item){
    const {id,end}=item;
    if(id==='controls')return verifyLanguages();
    if(id==='tour'){
        for(const target of pages){
            const {doc,get}=await start(frame,{target});
            requireThat(doc.title && visible(get('Choose')) &&
                !doc.querySelector('meta[name="robots"]')?.content.includes('noindex'),'page-language');
            for(const other of pages) {
                const link=doc.querySelector('link[rel="alternate"][hreflang="'+other.lang+'" i]');
                requireThat(link?.href==='https://phcode.dev'+other.path,'page-language');
            }
        }
        return;
    }
    const app=await start(frame), {get,click,select,ready,set}=app;
    const thumbs=()=>Array.from(get('Pages').children);
    const mode=value=>click(app.doc.querySelector('label:has(input[value="'+value+'"])'));
    if(id==='cancel')await cancelLoad(app);
    if(id==='pages'||id==='cancel'||id==='joined'){
        click('Example');
        await ready();
        const expected=[[612,792,0],[792,612,0],[500,360,90]];
        if(id==='joined'){
            mode('together');
            equal((await readPdf(await save(app,'Sample pages-pages.pdf'))).boxes,expected);
        }else{
            const files=await unpack(await save(app,'Sample pages-split.zip'));
            requireThat(files.size===3);
            for (let n=1;n<=3;n++)equal((await readPdf(files.get('page-'+n+'.pdf'))).boxes,[expected[n-1]]);
        }
        requireThat(!visible(get('Handoff')),'controls');
        return;
    }
    const values=Array.from({length:10},(_,i)=>280+i);
    const base=id==='phone'?'Roses-'.repeat(14)+'April':'Grove';
    select([[base+'.pdf',sheets(values)]]);
    if(id==='arrival')requireThat(visible(get('Pending'))&&get('Pending').textContent.includes('Grove.pdf'),'selection');
    await ready();
    requireThat(thumbs().length===10,'controls');
    if(id==='privacy')requireThat(get('FileName').hasAttribute('data-clarity-mask'),'labels');
    if(id==='chapters'){
        click(thumbs()[1]);
        requireThat(thumbs()[1].getAttribute('aria-pressed')==='false','selection');
    }
    mode('ranges');
    if(id==='bad-range'){
        for(const invalid of ['1-4, 3-8','7-11']){
            set('Ranges',invalid);
            click('Submit');
            await until(()=>visible(get('Feedback')),'recovery');
            noDownload(app);
        }
    }
    const n=end && Number(end);
    set('Ranges',n?'1-'+n+', '+(n+1)+'-10':'1-3, 5');
    const name=base+'-split.zip';
    const bytes=await save(app,name);
    if(n)await checkArchive(bytes,{['pages-1-'+n+'.pdf']:values.slice(0,n),['pages-'+(n+1)+'-10.pdf']:values.slice(n)});
    else await checkArchive(bytes,{'pages-1-3.pdf':values.slice(0,3),'page-5.pdf':[284]});
    if(id==='phone')await fit(app);
    if(id==='keep')await retained(app,name,()=>[get('Ranges').value,app.doc.querySelector('[name="splitPdfMode"]:checked').value,
        ...thumbs().map(el=>el.getAttribute('aria-pressed'))]);
}
