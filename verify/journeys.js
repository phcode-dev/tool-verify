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

export async function run(frame,item) {
    const {id, count=2, swap=false}=item;
    const app=await start(frame);
    const {click,get,select,ready}=app;
    const rows=()=>Array.from(get('List').children);
    const names=()=>rows().map(el=>el.querySelector('.merge-file-name').textContent);
    const sample=id==='sample'||id==='cancel';
    if(id==='cancel')await cancelLoad(app);
    if(sample){
        click('Example');
        const bytes=await save(app,'merged.pdf');
        equal((await readPdf(bytes)).boxes,[[612,792,0],[792,612,0],[612,792,0]]);
        requireThat(visible(get('ExampleLabel')) && !visible(get('Handoff')),'labels');
        select([['Garden.pdf',sheets([273])]]);
        await until(()=>!get('Choose').disabled);
        equal(names(),['Garden.pdf'],'reset');
        noDownload(app);
        return;
    }
    const inputs=Array.from({length:Number(count)},(_,i)=>['Row-'+(i+1)+'.pdf',sheets([220+8*i,221+8*i])]);
    const order=inputs.map((_,i)=>i);
    select(inputs,id==='from-folder');
    await ready();
    equal(names(),inputs.map(pair=>pair[0]),'selection');
    if(id==='bad-file'){
        select([['Empty.pdf',new Blob(['bad input'])]]);
        await until(()=>visible(get('Feedback')) && !get('Choose').disabled,'recovery');
        equal(names(),inputs.map(pair=>pair[0]),'recovery');
    }
    if(id==='interrupt'){
        click('Submit');
        click('Stop');
        await ready();
        noDownload(app);
        equal(names(),inputs.map(pair=>pair[0]),'recovery');
    }
    if(id==='from-folder'){
        const row=rows()[0];
        const key=k=>row.dispatchEvent(new app.win.KeyboardEvent('keydown',{key:k,bubbles:true,cancelable:true}));
        row.focus();
        for (const k of ['Enter','End','Escape']) key(k);
        equal(names(),inputs.map(pair=>pair[0]),'reset');
        for(const k of ['Enter','End','Enter'])key(k);
        order.push(order.shift());
    }else if(swap||['keep','arrange','phone'].includes(id)){
        click(rows()[1].querySelector('[data-action="up"]'));
        order.splice(0,2,1,0);
    }
    equal(names(),order.map(i=>inputs[i][0]),'controls');
    const bytes=await save(app,'merged.pdf');
    equal(await widths(bytes),order.flatMap(i=>[220+i*8,221+i*8]));
    if(id==='keep')await retained(app,'merged.pdf',names);
    if(id==='phone')await fit(app);
    if(id==='privacy')requireThat(get('List').hasAttribute('data-clarity-mask'),'labels');
    if(id==='arrange'){
        click(rows()[1].querySelector('[data-action="remove"]'));
        noDownload(app);
        requireThat(rows().length===1 && get('Submit').disabled,'reset');
        click('Clear');
        requireThat(!rows().length,'reset');
    }
}
