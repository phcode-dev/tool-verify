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

export async function run(frame,item){
    const {id,quality}=item;
    const initial=id==='opening';
    const app=await start(frame, initial ? {early:async current=>{
        await held(1);
        try {
            requireThat(current.get('Example').disabled && current.get('Choose').disabled,'initial');
        } finally {await release(1);}
    }} : {});
    const {get,click,ready,select,set,doc}=app;
    if(id==='search-card'){
        const blocks=[...doc.querySelectorAll('script[type="application/ld+json"]')].flatMap(el=>{
            const data=JSON.parse(el.textContent);
            return data['@graph'] || data;
        });
        requireThat(blocks.some(b=>b['@type']==='WebPage') && doc.title.length<=70,'labels');
        return;
    }
    if(id==='recover') {
        select([['plain.pdf',sheets([317])]]);
        await until(()=>visible(get('FileName')) && get('FileName').textContent==='plain.pdf' && !get('Choose').disabled);
        requireThat(get('Submit').disabled,'controls');
        noDownload(app);
        select([['broken.pdf',new Blob(['not-a-document'])]]);
        await until(()=>visible(get('Feedback')),'recovery');
        noDownload(app);
    }
    if(id==='cancel')await cancelLoad(app);
    const synthetic=['opening','pixels','privacy','keep','recover','phone'].includes(id);
    const name=synthetic?'Orchard':'Sample photo';
    const file=synthetic?await photoSheet():null;
    if(file)select([[name+'.pdf',file]]);
    else click('Example');
    await ready();
    if(id==='thumb'){
        await until(()=>visible(get('Preview').querySelector('canvas')),'preview');
        const canvas=get('Preview').querySelector('canvas');
        requireThat(canvas.width>1 && canvas.height>1,'preview');
        click('Clear');
        await until(()=>!visible(canvas) && visible(get('Example')),'reset');
        return;
    }
    if(!synthetic)requireThat(visible(get('ExampleLabel')),'labels');
    if(quality)set('Quality',quality);
    else if(id==='keep'||id==='pixels')set('Quality','43');
    if(quality)requireThat(get('Quality').value===quality,'controls');
    const target=name+'-compressed.pdf';
    click('Submit');
    await until(()=>visible(get('Download'))||(!get('Submit').hidden && /did not get smaller/.test(get('Status').textContent)));
    if(!visible(get('Download'))){
        requireThat(quality==='90','preview');
        noDownload(app);
        set('Quality','60');
        click('Submit');
    }
    const result=await app.output(target);
    const {boxes,images}=await readPdf(result);
    equal(boxes,file?[[272,360,0]]:[[600,800,0]]);
    requireThat(result.length<(file?.size||item.sampleBytes) && images.length>0,'preview');
    if(id==='pixels')requireThat(images.some(([w,h])=>w>1 && h>1 && w<720 && h<480),'preview');
    if(id==='keep')await retained(app,target,()=>[get('Quality').value,get('FileName').textContent]);
    if(id==='phone')await fit(app);
    if(id==='recompute'){
        set('Quality','38');
        noDownload(app);
        await save(app,target);
    }
    if(id==='privacy'){
        requireThat(get('FileName').textContent==='Orchard.pdf' && get('FileName').closest('[data-clarity-mask]'),'labels');
        click('Clear');noDownload(app);
        await until(()=>!visible(get('FileName')),'reset');
    }
    if(!file)requireThat(!visible(get('Handoff')),'controls');
}
