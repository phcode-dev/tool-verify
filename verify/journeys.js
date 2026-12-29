import {start} from './entry.js';
import {check,same,until,fire,set,click,visible,save} from './controls.js';

function entries(bytes){
    // This ZIP writer emits stored entries with lengths in their local headers.
    const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),files={};
    let p=0;
    while (view.getUint32(p,true)===0x04034b50) {
        const length=view.getUint32(p+18,true),n=view.getUint16(p+26,true);
        check(!view.getUint16(p+8,true)&&length>0&&length===view.getUint32(p+22,true),'preview');
        const data=p+30+n+view.getUint16(p+28,true);
        const name=new TextDecoder().decode(bytes.slice(p+30,p+30+n));
        check(!Object.hasOwn(files,name)&&data+length<=bytes.length,'preview');
        files[name]=bytes.slice(data,data+length);p=data+length;
    }
    same(Object.keys(files).sort(),['README.txt','apple-touch-icon.png','favicon-96x96.png','favicon.ico'],'labels');
    same(Array.from(files['favicon.ico'].slice(0,6)),[0,0,1,0,3,0]);
    for(const [key,size] of [['apple-touch-icon.png',180],['favicon-96x96.png',96]]){
        const header=new DataView(files[key].buffer);
        same([header.getUint32(0),header.getUint32(16),header.getUint32(20)],[0x89504e47,size,size]);
    }
    check(view.getUint32(p,true)===0x02014b50,'preview');
}
export async function run(frame,{id,lang,kind}){
    const early=id==='first-example'?doc=>{
        for(const key of ['Choose','Sample'])check(doc.getElementById('favicon'+key).matches(':disabled'),'initial');
    }:undefined;
    const {doc,win,get,language}=await start(frame,'#faviconChoose',{early});
    const el=k=>get('favicon'+k);
    const button=el('Download'),pad=el('Padding'),background=el('Background');
    const ready=()=>until(()=>!button.disabled && visible(el('Install')),'preview');
    async function image(){
        const c=doc.createElement('canvas');c.width=214;c.height=220;
        const brush=c.getContext('2d');brush.fillStyle='#468220';brush.fillRect(0,0,c.width,c.height);
        return new Promise(resolve=>c.toBlob(resolve,'image/png'));
    }
    function choose(blob) {
        const files=new win.DataTransfer();
        files.items.add(new win.File([blob],'new-leaf.png',{type:'image/png'}));
        el('File').files=files.files;fire(el('File'),'change');
    }
    await until(()=>!el('Choose').disabled);
    if(id==='original'){
        check(button.disabled);await language('de',true);return;
    }
    if(id==='generating'){
        const png=await image(),proto=win.HTMLCanvasElement.prototype,encode=proto.toBlob;
        const held=[];
        proto.toBlob=function(send,...rest){return encode.call(this,blob=>held.push(()=>send(blob)),...rest);};
        try{
            choose(png);
            await until(()=>held.length>0);
            check(button.disabled && el('Panel').dataset.state==='busy');
            await language('de');
        } finally {proto.toBlob=encode;for(const deliver of held)deliver();}
        await ready();
    }else if(kind==='sample'||early)click(el('Sample'));
    else choose(await image());
    await ready();
    const selector=background.getBoundingClientRect();
    check(selector.width>=44&&selector.height>=44,'bounds');
    if(id==='discard'){
        click(el('Reset'));check(button.disabled && !visible(el('Install')),'reset');
        const fresh=await language('de',true);
        check(fresh.querySelector('#faviconDownload:disabled'),'reset');return;
    }
    if(kind||id==='two-translations'){
        set(background,'dark');await ready();
        click(pad);await ready();check(pad.checked&&background.value==='dark');
    }
    const state=()=>[background.value,pad.checked,el('Html').value,Array.from(
        el('32Preview').getContext('2d').getImageData(16,16,1,1).data)];
    const prior=state(),bytes=await save(button,'favicon.zip');
    entries(bytes);check(prior[2].includes('favicon.ico'));
    if(kind!=='sample'&&!early)same(prior[3],[70,130,32,255],'preview');
    if(early||id==='generating')return;
    if(id==='bad-file'){
        choose(new win.Blob([],{type:'image/png'}));
        await until(()=>visible(el('Error')),'recovery');lang='es';
    }
    for(const code of lang?[lang]:['ar','fr']){
        await language(code);await ready();
        same(state(),prior,'active-language');
        if(id==='bad-file')check(visible(el('Error')),'recovery');
        const after=await save(button,'favicon.zip');
        check(bytes.length===after.length && bytes.every((v,i)=>after[i]===v),'preview');
        same(visible(el('Handoff')),kind!=='sample','preview');
    }
}
