import {add,archive,ensure,pauseLayout,save,shown,submit,waitFor} from './controls.js';
import {heic,photoBytes,close,decode,green,inspect,named,paper,red,sample} from './entry.js';
import {labels} from './locales.js';

const color='#165293', tint=[22,82,147,255];
function tune(ui,level=78,fill=color) {
    const set=(id,value)=>{
        const node=ui.el(id);
        ensure(!node.matches(':disabled'),'controls');
        node.value=value;
        node.dispatchEvent(new ui.win.Event('input',{bubbles:true}));
        node.dispatchEvent(new ui.win.Event('change',{bubbles:true}));
    };
    if(ui.el('imageCompression')) set('imageCompression','lossy');
    set('imageQuality',String(level));
    if(ui.el('imageBackground')) set('imageBackground',fill);
}
function values(ui,level=78) {
    const slider=ui.el('imageQuality');
    ensure(Number(slider.value)===level && slider.getAttribute('aria-valuetext')===level+'%' &&
        ui.el('imageQualityValue').textContent===level+'%','sync');
    const bg=ui.el('imageBackground');
    if(bg) ensure(bg.value===color && ui.el('imageBackgroundValue').textContent===color.toUpperCase(),'sync');
    if(ui.el('imageCompression')) ensure(ui.el('imageCompression').value==='lossy','sync');
}
function activate(ui,node) {
    ensure(shown(node) && !node.matches(':disabled') && node.tabIndex>=0,'controls');
    node.focus();
    ensure(ui.doc.activeElement===node,'controls');
    node.click();
}
async function example(ui) {
    activate(ui,ui.el('imageSample'));
    await waitFor(()=>ui.rows('ready').length===1,'selection');
    ensure(!shown(ui.el('imageHandoff')) && shown(ui.button('download')),'initial');
    ensure(ui.doc.activeElement===ui.el('imageChoose'),'controls');
}

export async function check(ui,ext,item) {
    const {win,doc,el,rows,button,change,resize}=ui;
    const {id,method}=item;
    const get=async(stem='leaf',n=0)=>decode(await save(ui,stem+'.'+ext,button('download',rows()[n])),ext);
    const leaf=()=>heic(ui);
    const one=()=>add(ui,[leaf()]);
    const verify=(image,more={})=>inspect(image,ext,{width:128,height:64,...more});
    const blue=[34,85,170,255];
    if(method) {
        if(item.replace) await example(ui);
        await add(ui,[heic(ui,'phone.view.heic')],method);
        ensure(rows().length===1 && rows()[0].querySelector('.image-name').textContent==='phone.view.heic','labels');
        verify(await get('phone.view'));
        return;
    }
    if(id.startsWith('double-')){
        const w=Number(id.split('-')[1]);
        doc.documentElement.style.fontSize='200%';
        await resize(w,900);
        const geometry=async controls=>{
            await pauseLayout(win);
            ensure(doc.documentElement.scrollWidth<=w+1,'overflow');
            for(const node of controls){
                const rect=node.getBoundingClientRect();
                ensure(rect.width>=44 && rect.height>=44 && rect.left>=-1 && rect.right<=w+1,'bounds');
                ensure(node.scrollWidth<=node.clientWidth+1,'wrapping');
            }
        };
        await geometry([el('imageChoose'),el('imageSample')]);
        await add(ui,[heic(ui,'sea'.repeat(32)+'.heic'),leaf()]);
        await geometry([button('remove'),button('download'),el('imageDownloadAll'),el('imageClear')]);
        verify(await get('leaf',1));
        return;
    }
    if(id==='redaction'){
        const mask=n=>n?.closest('[data-clarity-mask="true"]');
        for(const name of ['imageFiles','imageStatus','imageError']) ensure(mask(el(name)),'controls');
        await one();
        for(const surface of [el('imageRowTemplate').content,rows()[0]]) {
            for(const sel of ['.image-preview','.image-name','.image-meta']) ensure(mask(surface.querySelector(sel)),'controls');
        }
        ensure(!mask(button('download')) && !mask(button('remove')),'controls');
        return;
    }
    if(id==='tune-first'||id==='empty-again'){
        if(id==='empty-again'){
            await add(ui,[leaf(),heic(ui,'alt.heic')]);
            activate(ui,el('imageClear'));
            ensure(!rows().length,'reset');
        }
        tune(ui); values(ui);
        await change(id==='tune-first'?'de':'es');
        values(ui);
        await one(); values(ui);
        verify(await get(),{matte:tint});
        return;
    }
    if(id==='retain-file'){
        await one();
        const node=rows()[0], url=node.querySelector('img').src;
        for(const lang of ['fr','ar']){
            await change(lang);
            await labels(ui,lang);
            ensure(rows('ready')[0]===node && node.querySelector('img').src===url &&
                node.querySelector('.image-name').textContent==='leaf.heic','active-language');
        }
        verify(await get());
        return;
    }
    if(id==='try-demo'){
        ensure(!shown(el('imageHandoff')) && !rows().length,'initial');
        ensure(!win.performance.getEntriesByType('resource').some(e=>/libheif|\.heic$/.test(e.name)),'events');
        await example(ui);
        const out=await get('example');
        ensure(out.w>40 && out.h>40 && !shown(el('imageHandoff')),'preview');
        ensure(!(win.dataLayer||[]).some(a=>a[1]==='tool_success'||a[1]==='file_downloaded'),'events');
        return;
    }
    if(id==='focus-actions'){
        let opened=0;
        el('imageFiles').addEventListener('click',e=>{e.preventDefault();opened++;});
        activate(ui,el('imageChoose'));
        ensure(opened===1,'controls');
        await one();
        button('download').focus();
        ensure(doc.activeElement===button('download'),'controls');
        verify(await get());
        ensure(shown(el('imageHandoff')) && !JSON.stringify(win.dataLayer||[]).includes('leaf.heic'),'events');
        activate(ui,button('remove'));
        ensure(!rows().length && doc.activeElement===el('imageChoose'),'reset');
        return;
    }
    if(id==='writer-recovery'||id==='software-colors'){
        ensure((await fetch('/next-raster-failure',{method:'POST'})).status===204,'recovery');
        const Native=win.Worker, seen=[];
        win.Worker=class extends Native {
            constructor(...args){
                super(...args);
                this.addEventListener('message',e=>{if(e.data?.probe==='no-native')seen.push(e.data.type);});
            }
        };
        if(id==='writer-recovery'){
            await one();
            ensure(seen.includes('image/png') && (ext!=='jpg'||seen.includes('image/jpeg')),'recovery');
            const img=rows()[0].querySelector('img');
            await img.decode();
            verify(sample(img));
            verify(await get());
            return;
        }
        await add(ui,[heic(ui,'leaf.heic','tones')]);
        ensure(seen.includes('display-p3'),'recovery');
    }
    if(['bands','wide-colors','software-colors'].includes(id)){
        if(id!=='software-colors') await add(ui,[heic(ui,'leaf.heic',id==='bands'?'card':'tones')]);
        const image=await get();
        ensure(image.w===128 && image.h===64,'bounds');
        close(image.pixel(.25),id==='bands'?[207,36,62]:[43,169,192],10);
        close(image.pixel(.75),id==='bands'?[30,194,160]:[230,97,87],10);
        return;
    }
    if(id==='transparent'||id==='white-canvas'||id==='blue-canvas'){
        if(id==='blue-canvas') tune(ui,90,'#2255aa');
        await one();
        verify(await get(),{matte:id==='blue-canvas'?blue:paper});
        return;
    }
    if(id==='quality-slider') {
        const lengths=[];
        for(const q of [25,95]){
            tune(ui,q);
            await one();
            const bytes=await save(ui,'leaf.jpg');
            lengths.push(bytes.length);
            const out=await decode(bytes,'jpg');
            const img=rows()[0].querySelector('img');
            await img.decode();
            const thumb=sample(img);
            ensure(thumb.w===out.w && thumb.h===out.h,'bounds');
            for(const u of [.2,.48,.52,.8]) close(thumb.pixel(u),out.pixel(u),6);
            el('imageClear').click();
        }
        ensure(lengths[0]!==lengths[1],'preview');
        return;
    }
    if(id==='varied') {
        await add(ui,[leaf(),named(ui,'lost.heic',['invalid'],'image/heic'),heic(ui,'leaf.heic','card')],'drop',2);
        ensure(rows('error').length===1,'recovery');
        const members=await archive(ui,ext);
        ensure(members.size===2,'bounds');
        verify(await decode(members.get('leaf.'+ext),ext));
        verify(await decode(members.get('leaf (2).'+ext),ext),{opaque:true});
        return;
    }
    if(id==='blocked'){
        const Native=win.Worker;
        win.Worker=undefined;
        submit(ui,[leaf()]);
        await waitFor(()=>rows('error').length===1,'recovery');
        ensure(!shown(button('download')) && shown(button('retry')),'controls');
        win.Worker=Native;
        activate(ui,button('retry'));
        await waitFor(()=>rows('ready').length===1,'recovery');
        verify(await get());
        return;
    }
    if(id==='empty-busy'||id==='halt'){
        const Native=win.Worker;
        let task,ended=false;
        win.Worker=class {
            postMessage(data){task={target:this,id:data.id};}
            terminate(){ended=true;}
        };
        submit(ui,[leaf(),heic(ui,'sea.heic')]);
        await waitFor(()=>!!task && shown(el('imageCancel')),'controls');
        win.Worker=Native;
        activate(ui,el(id==='halt'?'imageCancel':'imageClear'));
        ensure(ended,'reset');
        task.target.onmessage({data:{id:task.id,error:'decode'}});
        await pauseLayout(win);
        if(id==='empty-busy'){
            ensure(!rows().length && !shown(el('imageHandoff')) && !el('imageSettings')?.disabled,'reset');
            await one();
        }else{
            ensure(rows('cancelled').length===2,'reset');
            activate(ui,button('retry'));
            await waitFor(()=>rows('ready').length===1,'recovery');
            ensure(rows('cancelled').length===1,'reset');
        }
        verify(await get());
        return;
    }
    if(['unusable','untagged','fields','color-profile'].includes(id)){
        const invalid=(bytes,n)=>named(ui,'bad-'+n+'.heic',[bytes],'image/heic');
        const change=(tag,by,value,base='card')=>{
            const bytes=photoBytes(base);
            const index=new TextDecoder('latin1').decode(bytes).indexOf(tag);
            ensure(index>=0,'bounds');
            bytes[index+by]=value;
            return bytes;
        };
        let inputs;
        if(id==='fields'){
            inputs=[photoBytes('card').slice(0,14),change('ispe',9,3),new Uint8Array(52)];
        }else if(id==='color-profile'){
            const override=photoBytes('icc');
            const offset=new TextDecoder('latin1').decode(override).indexOf('prof')+4;
            const view=new DataView(override.buffer);
            const count=view.getUint32(offset+128);
            let curve;
            for(let n=0;n<count;n++) {
                const entry=offset+132+n*12;
                const code=new TextDecoder().decode(override.slice(entry,entry+4));
                if(code==='rTRC')curve=offset+view.getUint32(entry+4);
            }
            ensure(curve && curve<override.length-16,'bounds');
            const unsupported=override.slice();
            unsupported[curve]=88;
            override.set([65,50,66,48],offset+132);
            inputs=[change('prof',12,7,'icc'),change('prof',16,88,'icc'),unsupported,override];
        }else{
            const vague=change('nclx',5,2);
            vague[new TextDecoder('latin1').decode(vague).indexOf('nclx')+7]=2;
            inputs=[vague,change('nclx',5,9),change('nclx',7,16)];
            if(id==='unusable') inputs.push(change('ftyp',7,115),new Uint8Array(30));
        }
        const good=id==='color-profile'?heic(ui,'leaf.heic','icc'):leaf();
        submit(ui,[...inputs.map(invalid),good]);
        await waitFor(()=>rows('error').length+rows('ready').length===inputs.length+1,'selection');
        ensure(rows('ready').length===1 && rows('error').every(r=>!shown(button('download',r))),'recovery');
        if(id==='untagged'||id==='color-profile') {
            ensure(rows('error').every(r=>/color/i.test(r.textContent)),'labels');
        }
        verify(await get('leaf',inputs.length),{opaque:id==='color-profile'});
        return;
    }
    throw Error('controls');
}
