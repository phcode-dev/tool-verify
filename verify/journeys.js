import {add,archive,ensure,pauseLayout,save,shown,submit,waitFor} from './controls.js';
import {expanded,stamp,turnCamera,card,close,decode,green,inspect,named,paper,probe,raw,red,sample} from './entry.js';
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

export async function check(ui, ext, item) {
    const {id,method}=item;
    const {win,doc,el,rows,button,change,resize}=ui;
    const get=async (stem='leaf',n=0)=>decode(await save(ui,stem+'.'+ext,button('download',rows()[n])),ext);
    const format=win.location.pathname.split('/').pop().split('-')[0];
    const photo=name=>format==='webp'?stamp(ui,'alpha',name):format==='avif'?stamp(ui,'glass',name):card(ui,name);
    const leaf=()=>photo('leaf.'+format);
    const one=async()=>add(ui,[await leaf()]);
    const empty=()=>{
        ensure(rows().length===0 && !shown(el('imageResults')) && !shown(el('imageHandoff')),'initial');
        ensure(shown(el('imageChoose')) && shown(el('imageSample')) && !el('imageChoose').disabled &&
            el('imageFiles').multiple && !el('imageSettings')?.disabled,'controls');
    };
    if(method) {
        if(item.replace) await example(ui);
        await add(ui,[await photo('a.b.'+format)],method);
        ensure(rows().length===1 && rows()[0].querySelector('.image-name').textContent==='a.b.'+format,'labels');
        inspect(await get('a.b'),ext);
        return;
    }
    if(id.startsWith('screen-') || id==='arabic-large') {
        const rtl=id==='arabic-large';
        if(rtl) {
            await change('ar');
            ensure(doc.documentElement.dir==='rtl','language');
            doc.documentElement.style.fontSize='175%';
        }
        const w=rtl?390:Number(id.split('-')[1]);
        await resize(w,w===320?568:820);
        const bounds=async nodes=>{
            await pauseLayout(win);
            ensure(doc.documentElement.scrollWidth<=w+1,'overflow');
            for(const node of nodes) {
                const r=node.getBoundingClientRect();
                ensure(shown(node) && r.left>=-1 && r.right<=w+1 && r.height>=44 && r.width>=44,'layout');
                ensure(node.scrollWidth<=node.clientWidth+1,'wrapping');
            }
        };
        await bounds([el('imageSample'),el('imageChoose')]);
        await add(ui,[await card(ui,'diary'.repeat(24)+'.png'),await leaf()]);
        await bounds([el('imageClear'),el('imageDownloadAll'),button('download'),button('remove')]);
        inspect(await get('leaf',1),ext);
        return;
    }
    if(['alpha','lossy','blank','turn','gif','still','glass','twist','mirror','offset','moving','next',
        'camera','flip-camera','right-camera','left-camera'].includes(id)){
        const angle={'flip-camera':2,'right-camera':6,'left-camera':8};
        const file=angle[id]?await turnCamera(ui,angle[id]):id==='camera'?
            await card(ui,'fern.jpg','camera'):stamp(ui,id);
        await add(ui,[file]);
        const motion=['offset','moving','next'].includes(id);
        if(motion) {
            const warning=rows()[0].querySelector('.image-warning');
            ensure(shown(warning) && /first frame/i.test(warning.textContent),'labels');
            await new Promise(finish=>setTimeout(finish,170));
        }
        const out=await get(file.name.split('.')[0]);
        const tall=['turn','twist','right-camera','left-camera'].includes(id);
        ensure(out.w===(tall?48:96) && out.h===(tall?96:48),'bounds');
        const reverse=['mirror','flip-camera','left-camera'].includes(id);
        for(const pos of [.25,.75]) {
            const pix=tall?out.pixel(.5,pos):out.pixel(pos);
            if(id==='blank'||(pos<.5 && ['glass','alpha','offset'].includes(id))) {
                if(ext==='jpg') close(pix,paper);
                else ensure(pix[3]===0,'preview');
            } else if(['moving','next'].includes(id)) close(pix,red);
            else close(pix,(pos>.5)!==reverse?green:red,14);
        }
        return;
    }
    if(id==='frame') {
        const file=stamp(ui,'frame');
        const reference=new win.Image();
        reference.src=win.URL.createObjectURL(file);
        let native=null;
        try { await reference.decode(); native=sample(reference); }
        catch(e) { ensure(['EncodingError','InvalidStateError'].includes(e.name),'preview'); }
        finally { win.URL.revokeObjectURL(reference.src); }
        submit(ui,[file,await leaf()]);
        await waitFor(()=>rows('ready').length+rows('error').length===2,'selection');
        if(native) {
            const out=await get('frame');
            ensure((native.w===80 && native.h===32) || (native.w===96 && native.h===48),'bounds');
            ensure(out.w===native.w && out.h===native.h,'bounds');
            for(const x of [.15,.35,.65,.85]) close(out.pixel(x),native.pixel(x),ext==='jpg'?12:2);
        }else ensure(rows()[0].dataset.state==='error' && /unsupported|cannot convert/i.test(rows()[0].textContent),'recovery');
        inspect(await get('leaf',1),ext);
        return;
    }
    if(['release-stop','erase-queue','wrong-id','after-clear','expired','stop-archive','skip-first'].includes(id)) {
        const Native=win.Worker, records=[];
        const archiving=id==='stop-archive';
        const files=[await leaf(),await card(ui,'stem.png')];
        if(archiving) await add(ui,files);
        win.Worker=class {
            constructor(...args){ this.args=args; }
            postMessage(msg) { records.push({msg,target:this}); }
            terminate() { this.stopped=true; this.underlying?.terminate(); }
        };
        const timeout=win.setTimeout;
        let expire;
        if(id==='expired') win.setTimeout=function(fn,wait,...args) {
            if(wait===45000) { expire=fn; return 0; }
            return timeout.call(win,fn,wait,...args);
        };
        if(archiving) activate(ui,el('imageDownloadAll'));
        else submit(ui,id==='skip-first'?files:[files[0]]);
        await waitFor(()=>records.length===1 && shown(el('imageCancel')),'selection');
        const {target,msg}=records[0];
        win.Worker=Native;
        win.setTimeout=timeout;
        const reply=data=>target.onmessage({data});
        if(archiving) {
            ensure(msg.operation==='zip','controls');
            activate(ui,el('imageCancel'));
            ensure(target.stopped && !ui.saved.length,'reset');
            await waitFor(()=>!el('imageDownloadAll').disabled && !shown(el('imageCancel')),'recovery');
            const contents=await archive(ui,ext);
            ensure(contents.size===2,'bounds');
            inspect(await decode(contents.get('leaf.'+ext),ext),ext);
            return;
        }
        if(id==='skip-first') {
            activate(ui,button('remove'));
            await waitFor(()=>rows('ready').length===1,'recovery');
            ensure(target.stopped && rows().length===1,'reset');
            inspect(await get('stem'),ext);
            return;
        }
        if(id==='erase-queue'||id==='after-clear') {
            el('imageClear').click();
            ensure(target.stopped,'reset');
            await waitFor(()=>!el('imageSettings')?.disabled,'reset');
            empty();
            if(id==='after-clear') {
                reply({id:msg.id,stage:'reading'});
                reply({id:msg.id,error:'unsupported'});
                await pauseLayout(win);
                empty();
                ensure(!(win.dataLayer||[]).some(e=>e[1]==='tool_success'),'events');
            }
            await one();
        } else if(id==='expired') {
            ensure(typeof expire==='function','timeout');
            expire();
            await waitFor(()=>rows('error').length===1 && shown(button('retry')),'recovery');
            ensure(target.stopped,'reset');
            activate(ui,button('retry'));
        } else {
            if(id==='wrong-id'){
                reply({id:msg.id+7,error:'decode'});
                await pauseLayout(win);
                ensure(!target.stopped && rows('converting').length===1,'sync');
            }
            el('imageCancel').focus();
            ensure(doc.activeElement===el('imageCancel'),'controls');
            target.underlying=new Native(...target.args);
            target.underlying.onmessage=e=>reply(e.data);
            target.underlying.postMessage(msg);
        }
        await waitFor(()=>rows('ready').length===1,'recovery');
        if(id==='release-stop') ensure(!shown(el('imageCancel')) && [button('download'),el('imageChoose'),el('imageDownloadAll')].includes(doc.activeElement),'controls');
        inspect(await get(),ext);
        return;
    }
    if(['wall','wide','too-many','one-large','group-large','outside'].includes(id)) {
        const once=await leaf();
        await add(ui,[once]);
        if(id==='outside') {
            const box=new win.DataTransfer();
            box.items.add(once);
            const drop=new win.Event('drop',{bubbles:true,cancelable:true});
            Object.defineProperty(drop,'dataTransfer',{value:box});
            doc.body.dispatchEvent(drop);
            ensure(drop.defaultPrevented && shown(el('imageError')) && rows().length===1,'controls');
        } else if(id==='too-many') {
            submit(ui,Array(100).fill(once));
            ensure(shown(el('imageError')) && rows().length===1,'bounds');
        } else if(id==='one-large'||id==='group-large') {
            const part=new win.Blob([new Uint8Array(1024**2)]);
            const hefty=named(ui,'large.png',Array(50).fill(part));
            if(id==='group-large'){
                submit(ui,Array(4).fill(hefty));
                ensure(rows().length===1 && shown(el('imageError')),'bounds');
            }else{
                submit(ui,[named(ui,'large.png',[hefty,'a'])]);
                ensure(rows('error').length===1 && !shown(button('retry',rows()[1])),'bounds');
            }
        }else{
            submit(ui,[probe(ui,id)]);
            await waitFor(()=>rows('error').length===1,'bounds');
            ensure(!shown(button('retry',rows()[1])) && /16,?384|24/.test(rows()[1].textContent),'labels');
        }
        inspect(await get(),ext);
        return;
    }
    if(['focus-demo','replace-wait','demo-slow','end-wait'].includes(id)) {
        let signal,respond,trigger;
        const normal=win.fetch.bind(win);
        const original=win.setTimeout;
        win.fetch=(url,opts)=>{
            if(!opts?.signal) return normal(url,opts);
            signal=opts.signal;
            return new Promise((resolve,reject)=>{
                respond=resolve;
                if(id==='demo-slow') signal.addEventListener('abort',()=>reject(new win.DOMException('stalled','AbortError')));
            });
        };
        if(id==='demo-slow')win.setTimeout=function(fn,delay,...args) {
            if(delay===15000) {trigger=fn; return 0;}
            return original.call(win,fn,delay,...args);
        };
        activate(ui,el('imageSample'));
        await waitFor(()=>signal && el('imageSample').disabled,'controls');
        win.fetch=normal;
        win.setTimeout=original;
        ensure(doc.activeElement===el('imageChoose'),'controls');
        if(id==='demo-slow') {
            ensure(typeof trigger==='function','timeout');
            trigger();
            await waitFor(()=>shown(el('imageError')),'recovery');
            ensure(signal.aborted && !el('imageSample').disabled && !el('imageSettings')?.disabled,'controls');
            await one(); inspect(await get(),ext);
        } else if(id==='focus-demo'){
            const external=doc.querySelector('.tool-guide-item summary');
            external.focus();
            const card=await leaf();
            respond(new win.Response(card));
            await waitFor(()=>rows('ready').length===1,'selection');
            ensure(doc.activeElement===external,'controls');
            inspect(await get('example'),ext);
        } else {
            if(id==='replace-wait') await one();
            else win.dispatchEvent(new win.Event('pagehide'));
            ensure(signal.aborted,'reset');
            respond(new win.Response('',{status:503}));
            await pauseLayout(win);
            ensure(!shown(el('imageError')),'recovery');
            if(id==='replace-wait') inspect(await get(),ext);
            else ensure(!rows().length,'reset');
        }
        return;
    }
    if(['prerender','italian-rows','arabic-rows'].includes(id)) {
        await add(ui,[await leaf(),named(ui,'empty.png',[])],'browse',1);
        const mark=rows()[0].querySelector('img').src;
        const target=id==='prerender'?'de':id==='italian-rows'?'it':'ar';
        const err=()=>rows()[1].querySelector('.image-message').textContent;
        const before=err();
        if(id!=='prerender') await change(target);
        await labels(ui,target);
        ensure(doc.documentElement.lang===target && rows('error').length===1 &&
            rows()[0].querySelector('img').src===mark,'active-language');
        ensure(err() && (id==='prerender'||err()!==before),'translation');
        inspect(await get(),ext);
        return;
    }
    if(id==='scale'){
        doc.documentElement.style.fontSize='200%';
        await resize(390,844);
        await add(ui,[await leaf(),named(ui,'lost.png',[])],'drop',1);
        await pauseLayout(win);
        ensure(doc.documentElement.scrollWidth<=391,'overflow');
        for(const node of [button('remove'),button('download'),el('imageClear')]) {
            const r=node.getBoundingClientRect();
            ensure(r.left>=0 && r.right<=391 && r.height>=44 && r.width>=44,'layout');
        }
        inspect(await get(),ext);
        return;
    }
    if(id==='redaction'){
        const marked=node=>!!node.closest('[data-clarity-mask="true"]');
        const body=el('imageRowTemplate').content;
        for(const q of ['.image-preview','.image-name','.image-meta']) ensure(marked(body.querySelector(q)),'controls');
        await one();
        for(const q of ['.image-preview','.image-name','.image-meta']) ensure(marked(rows()[0].querySelector(q)),'controls');
        ensure(!marked(button('download')) && !marked(button('remove')),'controls');
        return;
    }
    if(id==='twice'||id==='many-names'){
        if(id==='twice') {
            const file=await leaf();
            await add(ui,[file]); await add(ui,[file],'browse',2);
            const data=await archive(ui,ext);
            ensure([...data.keys()].join()===['leaf.'+ext,'leaf (2).'+ext].join(),'labels');
            for(const entry of data.values()) inspect(await decode(entry,ext),ext);
            el('imageClear').click(); empty();
        } else {
            const inputs=['Lake.png','lake.jpg','cafe\u0301.png','café.jpg','folder/Lake.png'];
            await add(ui,await Promise.all(inputs.map(name=>card(ui,name))));
            const data=await archive(ui,ext);
            const stems=['Lake','lake (2)','café','café (2)','Lake (3)'];
            ensure([...data.keys()].join()===stems.map(s=>s+'.'+ext).join(),'labels');
            for(const entry of data.values()) inspect(await decode(entry,ext),ext);
        }
        return;
    }
    if(id==='denied'){
        await one();
        const anchor=win.HTMLAnchorElement.prototype, click=anchor.click;
        anchor.click=()=>{throw new win.DOMException('denied','NotAllowedError');};
        button('download').click();
        ensure(shown(el('imageError')) && !ui.saved.length && !(win.dataLayer||[]).some(a=>a[1]==='file_downloaded'),'recovery');
        anchor.click=click;
        inspect(await get(),ext);
        ensure(!shown(el('imageError')),'reset');
        return;
    }
    if(id==='dismiss'){
        await add(ui,[await leaf(),await card(ui,'tulip.png'),await card(ui,'tree.png')]);
        activate(ui,button('remove',rows()[1]));
        ensure(rows().length===2 && doc.activeElement===button('remove',rows()[1]),'reset');
        const data=await archive(ui,ext);
        ensure([...data.keys()].join()===['leaf.'+ext,'tree.'+ext].join(),'labels');
        return;
    }
    if(id==='inline') {
        win.Worker=undefined;
        await one();
        inspect(await get(),ext);
        return;
    }
    if(id==='try-demo'||id==='access-demo') {
        await example(ui);
        const result=await get('example');
        ensure(result.w>20 && result.h>20 && !shown(el('imageHandoff')),'bounds');
        ensure(!(win.dataLayer||[]).some(a=>a[1]==='tool_success'||a[1]==='file_downloaded'),'events');
        if(id==='access-demo') {
            button('download').focus();
            ensure(doc.activeElement===button('download'),'controls');
            activate(ui,button('remove'));
            ensure(doc.activeElement===el('imageChoose'),'reset');
        }
        return;
    }
    if(id==='manual-next') {
        empty();
        await add(ui,[await leaf(),await card(ui,'b.png')]);
        inspect(await get(),ext);
        ensure(shown(el('imageHandoff')) && /^https:\/\/web\.phcode\.dev\//.test(el('imagePhoenixLink').href),'navigation');
        ensure((win.dataLayer||[]).filter(e=>e[1]==='tool_success').length===1,'events');
        el('imageClear').click();
        empty();
        return;
    }
    if(id==='in-memory') {
        const photo=expanded(ui,format);
        ensure(photo.size===40*1024*1024,'bounds');
        let count=0,peak=0,live=0,pulse=0,last=performance.now(),max=0;
        const Native=win.Worker;
        win.Worker=class extends Native{
            constructor(...args){super(...args);count++;peak=Math.max(peak,++live);}
            terminate(){live--;super.terminate();}
        };
        const beat=()=>{let now=performance.now();max=Math.max(max,now-last);last=now;pulse++;};
        const tick=win.setInterval(beat,12);
        try{await add(ui,[photo]);beat();}finally{win.clearInterval(tick);}
        ensure(count===1 && peak===1 && !live && pulse>=2 && max<1500,'events');
        inspect(await get('heap'),ext);
        return;
    }
    const useLossy=()=>tune(ui,79);
    const blocked=async()=>{
        await waitFor(()=>rows('error').length===1,'recovery');
        ensure(!shown(button('download')) && el('imageDownloadAll').disabled && !ui.saved.length &&
             !shown(el('imageHandoff')),'controls');
    };
    if(['clean-more','compact-more'].includes(id)) {
        const clean=id==='clean-more';
        if(!clean) useLossy();
        await one();
        ensure(el('imageCompression').matches(':disabled'),'controls');
        el('imageCompression').value=clean?'lossy':'lossless';
        await add(ui,[await card(ui,'branch.png')],'drop',2);
        ensure(el('imageCompression').value===(clean?'lossless':'lossy'),'sync');
        const entries=await archive(ui,ext);
        ensure(entries.size===2,'labels');
        for(const bytes of entries.values()) {
            const chunks=new TextDecoder('latin1').decode(bytes);
            ensure(chunks.includes(clean?'VP8L':'VP8 '),'preview');
            inspect(await decode(bytes,ext),ext);
        }
        el('imageClear').click();
        ensure(el('imageCompression').value===(clean?'lossless':'lossy') && !el('imageSettings').disabled,'sync');
        return;
    }
    if(id==='edge-limit') {
        await add(ui,[await card(ui,'border.png','solid',16383,2)]);
        submit(ui,[await card(ui,'over.png','solid',16384,2),probe(ui,'wall')]);
        await waitFor(()=>rows('error').length===2,'bounds');
        ensure(rows('error').every(r=>!shown(button('download',r)) && !shown(button('retry',r))),'controls');
        const img=await get('border');
        ensure(img.w===16383 && img.h===2,'bounds');
        return;
    }
    if(id==='no-thread'||id==='false-loss'||id==='out-of-space'||id==='no-codec'){
        const real=win.Worker;
        const sent=[];
        const factory=win.HTMLCanvasElement.prototype;
        const write=factory.toBlob;
        let read=0;
        const nativeRead=win.Blob.prototype.arrayBuffer;
        win.Blob.prototype.arrayBuffer=function(){read++;return nativeRead.call(this);};
        factory.toBlob=function(done,type){
            sent.push(type);
            done(id==='false-loss'?stamp(ui,'lossy'):null);
        };
        if(id==='no-thread'||id==='false-loss') win.Worker=undefined;
        else {
            if(id==='no-codec') useLossy();
            win.OffscreenCanvas=undefined;
            win.Worker=class {
                postMessage(c) {win.queueMicrotask(()=>this.onmessage({data:{
                    id:c.id,error:id==='out-of-space'?'webp-memory':'unsupported'
                }}));}
                terminate(){}
            };
        }
        submit(ui,[await leaf()]);
        await blocked();
        if(id==='no-codec') ensure(sent.includes('image/webp'),'recovery');
        if(id==='no-thread'||id==='false-loss') ensure(!read && !sent.length,'events');
        win.Worker=real;
        win.Blob.prototype.arrayBuffer=nativeRead;
        factory.toBlob=write;
        activate(ui,button('retry'));
        await waitFor(()=>rows('ready').length===1,'recovery');
        inspect(await get(),ext);
        return;
    }
    if(id.startsWith('false-') || id==='short-riff'){
        win.Worker=undefined;
        win.OffscreenCanvas=undefined;
        useLossy();
        const source=await card(ui,'leaf.png','solid',id==='false-width'?72:96,48);
        let invalid;
        if(id==='false-type') invalid=source;
        else if(id==='false-wrapper') invalid=new win.Blob([source],{type:'image/webp'});
        else if(id==='false-mode') invalid=stamp(ui,'alpha');
        else if(id==='false-width') invalid=stamp(ui,'lossy');
        else invalid=stamp(ui,'lossy').slice(0,25,'image/webp');
        let calls=0;
        win.HTMLCanvasElement.prototype.toBlob=function(done,type){
            if(type==='image/webp')calls++;
            done(invalid);
        };
        submit(ui,[source]);
        await blocked();
        ensure(calls===1,'events');
        return;
    }
    if(id==='native-compress'||id==='html-decode'){
        win.Worker=undefined;
        win.OffscreenCanvas=undefined;
        if(id==='html-decode') win.createImageBitmap=undefined;
        useLossy();
        const support=doc.createElement('canvas').toDataURL('image/webp',.79).startsWith('data:image/webp;');
        const factory=win.HTMLCanvasElement.prototype;
        const write=factory.toBlob;
        let attempts=0;
        factory.toBlob=function(done,type,q) {
            if(type==='image/webp') attempts++;
            return write.call(this,done,type,q);
        };
        submit(ui,[await leaf()]);
        if(support){
            await waitFor(()=>rows('ready').length===1,'recovery');
            inspect(await get(),ext);
        } else await blocked();
        ensure(attempts>0 && !win.performance.getEntriesByType('resource').some(r=>r.name.includes('.wasm')),'events');
        return;
    }
    if(id==='on-demand'){
        const unknown=()=>win.performance.getEntriesByType('resource').some(e=>/\.wasm/.test(e.name));
        ensure(!unknown(),'initial');
        const seen=[],Native=win.Worker;
        const response=await fetch('/next-raster-failure',{method:'POST'});
        ensure(response.status===204,'controls');
        win.Worker=class extends Native {
            constructor(...args) {
                super(...args);
                this.addEventListener('message',e=>{if(e.data?.probe==='codec') seen.push(e.data.sameOrigin);});
            }
        };
        await one();
        inspect(await get(),ext);
        ensure(seen.length && seen.every(Boolean) && !unknown(),'events');
        return;
    }
    if(id==='megapixels') {
        const native=win.Worker;
        let peak=0,live=0,started=0,beats=0;
        const file=await card(ui,'large.png','solid',2048,1152);
        win.Worker=class extends native{
            constructor(...args){super(...args);started++;peak=Math.max(++live,peak);}
            terminate(){live--;super.terminate();}
        };
        const tick=win.setInterval(()=>beats++,20);
        try {await add(ui,[file,file]);} finally {win.clearInterval(tick);}
        ensure(beats>=2 && peak===1 && started===2 && live===0,'events');
        inspect(await get('large'),ext,{width:2048,height:1152,opaque:true});
        inspect(await get('large (2)',1),ext,{width:2048,height:1152,opaque:true});
        return;
    }
    if(id.startsWith('long-')){
        const width=Number(id.split('-')[1]);
        await resize(width,900);
        ensure(doc.documentElement.lang==='de','language');
        doc.documentElement.style.fontSize='200%';
        await pauseLayout(win);
        const fits=el=>{
            const rect=el.getBoundingClientRect();
            ensure(rect.left>=-1 && rect.right<=width+1 && rect.height>0,'bounds');
            ensure(el.scrollWidth<=el.clientWidth+1,'wrapping');
        };
        for(const k of ['imageChoose','imageSample','imageCompression','imageQualityValue']) fits(el(k));
        useLossy();
        await one(); values(ui,79);
        fits(button('download'));
        ensure(doc.documentElement.scrollWidth<=width+1,'layout');
        inspect(await get(),ext);
        return;
    }
    if(id.startsWith('above-')){
        const [,lang,size]=id.split('-'), width=Number(size);
        const pre=['en','de','fr','pt-br','es'].includes(lang);
        if(!pre) await change(lang);
        ensure(doc.documentElement.lang===lang,'language');
        const h=width===320?900:844;
        ensure(win.innerWidth===width && win.innerHeight===h && win.scrollY===0,'alignment');
        await pauseLayout(win);
        const choose=el('imageChoose'), b=choose.getBoundingClientRect();
        ensure(b.bottom<=h+1 && b.left>=0 && b.right<=width+1 && b.top>=0 &&
            b.height>=44 && doc.documentElement.scrollWidth<=width+1,'bounds');
        ensure(choose.contains(doc.elementFromPoint((b.left+b.right)/2,(b.top+b.bottom)/2)),'layer');
        if(width===320) {
            await resize(width,568);
            choose.scrollIntoView({block:'center',behavior:'instant'});
            await pauseLayout(win);
            const small=choose.getBoundingClientRect();
            ensure(small.top>=0 && small.bottom<=568 && small.height>=44 &&
                choose.contains(doc.elementFromPoint((small.left+small.right)/2,(small.top+small.bottom)/2)),'layer');
            let requests=0;
            el('imageFiles').addEventListener('click',event=>{event.preventDefault();requests++;});
            choose.click();
            ensure(requests===1,'controls');
        }
        return;
    }
    if(id==='underlay'){
        tune(ui,92);
        await add(ui,[stamp(ui,'blend')]);
        const out=await get('blend');
        close(out.pixel(.13),tint);
        close(out.pixel(.5),[22,75,134,255]);
        close(out.pixel(.87),green);
        return;
    }
    if(id==='levels'){
        const source=await card(ui,'texture.png','detail',256,128),encoded=[];
        const original=await decode(new Uint8Array(await source.arrayBuffer()),'png');
        for(const level of [1,50,100]){
            tune(ui,level);
            await add(ui,[source]);
            const bytes=await save(ui,'texture.'+ext);
            const output=await decode(bytes,ext);
            ensure(output.w===256 && output.h===128,'bounds');
            let error=0;
            for(let y=.05;y<1;y+=.07) for(let x=.025;x<1;x+=.05) {
                const a=original.pixel(x,y),b=output.pixel(x,y);
                for(const j of [0,1,2]) error+=(a[j]-b[j])**2;
            }
            encoded.push({n:bytes.length,error});
            el('imageClear').click();
        }
        ensure(encoded[0].n<encoded[1].n && encoded[1].n<encoded[2].n &&
            encoded[0].error>encoded[1].error && encoded[1].error>encoded[2].error,'preview');
        return;
    }
    if(id==='frozen') {
        tune(ui);
        await one();
        ensure(el('imageBackground').matches(':disabled'),'controls');
        el('imageQuality').value='15';
        el('imageBackground').value='#00ff00';
        await add(ui,[await card(ui,'bud.png')],'drop',2);
        values(ui);
        inspect(await get('bud',1),ext,{matte:tint});
        return;
    }
    switch(id) {
    case 'begin':
        empty();
        ensure(doc.querySelectorAll('h1').length===1 && el('imageFiles').getAttribute('aria-label'),'labels');
        for(const k of ['imageQuality','imageBackground','imageCompression']) {
            const field=el(k);
            if(field) ensure(field.labels.length>0,'labels');
        }
        break;
    case 'tune-first':
    case 'empty-again': {
        const original=doc;
        if(id==='empty-again') {
            await add(ui,[await card(ui,'a.png'),await card(ui,'b.png')]);
            activate(ui,el('imageClear'));
            empty();
        }
        tune(ui);
        values(ui);
        await change(id==='tune-first'?'es':'de');
        ensure(original===win.document && !rows().length,'active-language');
        values(ui);
        await one();
        values(ui);
        inspect(await get(),ext,{matte:tint});
        break;
    }
    case 'retain-file': {
        await one();
        const img=rows()[0].querySelector('img').src;
        for(const lang of ['fr','ar']) {
            await change(lang);
            await labels(ui,lang);
            ensure(rows('ready').length===1 && rows()[0].querySelector('img').src===img &&
                rows()[0].querySelector('.image-name').textContent==='leaf.'+format,'active-language');
        }
        inspect(await get(),ext);
        break;
    }
    case 'indexed':
    case 'ramp':
    case 'upright':
    case 'first':
    case 'cover': {
        await add(ui,[probe(ui,id)]);
        const out=await get(id);
        if(id==='upright') {
            ensure(out.w===24 && out.h===48,'bounds');
            close(out.pixel(.5,.25),red); close(out.pixel(.5,.75),green);
        } else if(id==='first' || id==='cover') {
            const message=rows()[0].querySelector('.image-warning');
            ensure(shown(message) && /still image/i.test(message.textContent),'labels');
            ensure(out.w===(id==='first'?48:12) && out.h===(id==='first'?24:9),'bounds');
            for(const x of [.1,.5,.9]) close(out.pixel(x,x),id==='first'?red:[22,68,121,255]);
        } else {
            ensure(out.w===48 && out.h===24,'bounds');
            if(id==='ramp') [9,127,243].forEach((v,i)=>close(out.pixel((i+.5)/3),[v,v,v,255]));
            else {
                if(ext==='jpg') {
                    close(out.pixel(.15),paper);
                    close(out.pixel(.5),[138,161,188,255]);
                } else {
                    ensure(out.pixel(.15)[3]===0,'preview');
                    close(out.pixel(.5),[22,68,121,128]);
                }
                close(out.pixel(.85),green);
            }
        }
        break;
    }
    case 'opaque-strip':
    case 'clear-strip': {
        const opaque=id==='opaque-strip';
        await add(ui,[await card(ui,'tile.png',opaque?'solid':'alpha')]);
        inspect(await get('tile'),ext,{opaque});
        ensure(/96\s*×\s*48/.test(rows()[0].querySelector('.image-meta').textContent),'labels');
        break;
    }
    case 'tune-export': {
        const texture=await card(ui,'fern.png','detail',192,96), sizes=[];
        for(const q of [25,93]) {
            tune(ui,q);
            await add(ui,[texture,probe(ui,'indexed')]);
            const file=await save(ui,'fern.'+ext);
            sizes.push(file.length);
            const result=await decode(file,ext);
            ensure(result.w===192 && result.h===96,'bounds');
            const strip=await get('indexed',1);
            close(strip.pixel(.15),tint,18);
            close(strip.pixel(.5),[22,75,134,255],18);
            close(strip.pixel(.85),green,18);
            el('imageClear').click();
        }
        ensure(sizes[0]<sizes[1],'preview');
        break;
    }
    case 'thumbnail': {
        await one();
        const img=rows()[0].querySelector('img');
        await img.decode();
        const small=sample(img);
        ensure(small.w===2*small.h && small.w<=160,'bounds');
        const bytes=await save(ui,'leaf.'+ext);
        const out=await decode(bytes,ext);
        inspect(out,ext);
        for(const x of [.25,.75]) close(small.pixel(x),out.pixel(x),12);
        const meta=rows()[0].querySelectorAll('.image-meta span');
        ensure(meta.length===2 && meta[0].textContent.includes('96 × 48'),'labels');
        const info=meta[1].textContent;
        const kb=bytes.length/1024;
        const label=bytes.length<1024 ? bytes.length+' B' : kb.toFixed(kb<10?1:0)+' KB';
        ensure(info.includes(label) && info.includes('leaf.'+ext),'labels');
        break;
    }
    case 'same-matte': {
        tune(ui);
        await one();
        ensure(el('imageQuality').matches(':disabled'),'controls');
        await add(ui,[await card(ui,'branch.png')],'drop',2);
        values(ui);
        inspect(await get(),ext,{matte:tint});
        inspect(await get('branch',1),ext,{matte:tint});
        el('imageClear').click(); empty(); values(ui);
        break;
    }
    case 'swap-sample': {
        await example(ui);
        const out=await get('example');
        ensure(out.w>10 && out.h>10,'bounds');
        ensure(!(win.dataLayer||[]).some(a=>a[0]==='event' && ['tool_success','file_downloaded'].includes(a[1])),'events');
        await one();
        ensure(shown(el('imageHandoff')) && rows().length===1,'selection');
        inspect(await get(),ext);
        break;
    }
    case 'restore-sample': {
        const request=win.fetch;
        let calls=0;
        win.fetch=(resource,init)=>{
            if(init?.signal) {calls++; return Promise.resolve(new win.Response('',{status:404}));}
            return request.call(win,resource,init);
        };
        activate(ui,el('imageSample'));
        await waitFor(()=>shown(el('imageError')),'recovery');
        ensure(calls===1 && !el('imageSample').disabled && !el('imageSettings')?.disabled,'recovery');
        win.fetch=request;
        await one();
        inspect(await get(),ext);
        break;
    }
    case 'twenty':
    case 'keep-valid': {
        const ok=id==='twenty'?20:2;
        const a=await photo('reef.'+format), b=await card(ui,'reef.jpg','camera');
        const files=Array.from({length:ok},(_,n)=>n%2?b:a);
        if(id==='keep-valid') files.splice(1,0,named(ui,'lost.png',['no image']));
        await add(ui,files,'drop',ok);
        ensure(rows('error').length===files.length-ok && rows().length===files.length,'selection');
        const zipped=await archive(ui,ext);
        ensure(zipped.size===ok,'bounds');
        let index=0;
        for(const [name,data] of zipped) {
            ensure(name==='reef'+(index?' ('+(index+1)+')':'')+'.'+ext,'labels');
            inspect(await decode(data,ext),ext,{opaque:index%2===1});
            index++;
        }
        break;
    }
    case 'angle-name': {
        const title='river<em>rocks.avi';
        const still=await leaf();
        await add(ui,[named(ui,title,[still],'video/x-msvideo')]);
        const name=rows()[0].querySelector('.image-name');
        ensure(!name.children.length && name.textContent===title,'labels');
        inspect(await get('river_em_rocks'),ext);
        break;
    }
    case 'over-bound': {
        const block=new win.Blob([new Uint8Array(1024*1024)]);
        const jumbo=named(ui,'big.png',[...Array(50).fill(block),'a']);
        await one();
        submit(ui,[probe(ui,'wall'),probe(ui,'wide'),jumbo]);
        await waitFor(()=>rows('error').length===3,'bounds');
        for(const node of rows('error')) ensure(!shown(button('retry',node)) && !shown(button('download',node)),'controls');
        inspect(await get(),ext);
        break;
    }
    case 'requeue': {
        const normal=win.Worker;
        let closed=0;
        win.Worker=class {postMessage(){} terminate(){closed++;}};
        submit(ui,[await leaf(),await card(ui,'petal.png')]);
        await waitFor(()=>rows('converting').length===1 && shown(el('imageCancel')),'controls');
        activate(ui,el('imageCancel'));
        ensure(closed>0 && rows('cancelled').length===2 && doc.activeElement===el('imageChoose'),'reset');
        win.Worker=normal;
        activate(ui,button('retry'));
        await waitFor(()=>rows('ready').length===1,'recovery');
        inspect(await get(),ext);
        activate(ui,el('imageClear')); empty();
        break;
    }
    case 'writer-recovery': {
        ensure((await fetch('/next-raster-failure',{method:'POST'})).status===204,'recovery');
        const Native=win.Worker, seen=[];
        win.Worker=class extends Native {
            constructor(src,opts) {
                super(src,opts);
                this.addEventListener('message',e=>{
                    if(e.data?.probe==='no-native') seen.push(e.data.type);
                });
            }
        };
        await one();
        ensure(seen.includes('image/png') && (ext!=='jpg' || seen.includes('image/jpeg')),'recovery');
        const image=rows()[0].querySelector('img');
        await image.decode();
        inspect(sample(image),ext);
        inspect(await get(),ext);
        break;
    }
    case 'element-decoder': {
        win.Worker=undefined;
        win.OffscreenCanvas=undefined;
        const calls=[];
        win.createImageBitmap=undefined;
        const make=win.URL.createObjectURL.bind(win.URL);
        win.URL.createObjectURL=file=>{calls.push(file.type);return make(file);};
        await one();
        ensure(calls.includes('image/'+format),'recovery');
        inspect(await get(),ext);
        break;
    }
    case 'open-guide': {
        const skip=doc.querySelector('a.skip-link');
        activate(ui,skip);
        ensure(win.location.hash===skip.hash && doc.querySelector(skip.hash),'navigation');
        const main=doc.querySelector('.tool-guide-item summary');
        const privacy=doc.querySelector('[data-i18n="WEBP_PRIVACY_TITLE"]').closest('summary');
        for(const sum of [privacy,main]) {
            const detail=sum.closest('details');
            const before=detail.open;
            activate(ui,sum);
            await waitFor(()=>detail.open!==before,'controls');
            if(before) activate(ui,sum);
            await waitFor(()=>detail.open && shown(sum.nextElementSibling),'controls');
        }
        break;
    }
    case 'focus-actions': {
        let pick=0;
        el('imageFiles').addEventListener('click',e=>{e.preventDefault(); pick++;});
        if(el('imageQuality') && !el('imageQuality').matches(':disabled')) {
            el('imageQuality').focus();
            ensure(doc.activeElement===el('imageQuality'),'controls');
            tune(ui,82,'#ffffff');
        }
        activate(ui,el('imageChoose'));
        ensure(pick===1,'controls');
        await one();
        button('download').focus();
        ensure(doc.activeElement===button('download'),'controls');
        inspect(await get(),ext);
        activate(ui,button('remove'));
        empty();
        ensure(doc.activeElement===el('imageChoose'),'reset');
        break;
    }
    case 'content-boundary': {
        const secret='grove-9834';
        const requests=[],fetcher=win.fetch.bind(win);
        win.fetch=(input,config)=>{
            requests.push([input.url||String(input), config?.method,config?.body]);
            return fetcher(input,config);
        };
        await add(ui,[await card(ui,secret+'.png')]);
        inspect(await get(secret),ext);
        for(const selector of ['#imageError','#imageStatus','#imageFiles','.image-details','.image-preview']) {
            const list=[...doc.querySelectorAll(selector)];
            ensure(list.length && list.every(e=>e.closest('[data-clarity-mask="true"]')),'controls');
        }
        const events=(win.dataLayer||[]).map(a=>Array.from(a)).filter(a=>a[0]==='event');
        for(const event of ['tool_engaged','tool_success','file_downloaded'])
            ensure(events.filter(a=>a[1]===event).length===1,'events');
        const resources=win.performance.getEntriesByType('resource').map(e=>e.name);
        ensure(!JSON.stringify([requests,events,resources,win.localStorage,win.sessionStorage]).includes(secret),'events');
        ensure(requests.every(([,m,b])=>(!m || m==='GET') && !b),'events');
        break;
    }
    case 'initial-html': {
        const response=await fetch(win.location.href);
        ensure(response.ok,'navigation');
        const source=await response.text();
        const template=doc.createElement('template');
        template.innerHTML=source;
        const html=template.content;
        const canonical=html.querySelectorAll('link[rel="canonical"]');
        ensure(canonical.length===1 && canonical[0].href==='https://phcode.dev'+win.location.pathname,'labels');
        ensure(html.querySelectorAll('h1').length===1 && html.querySelectorAll('details summary').length>=3 &&
            html.querySelector('#imageSample').textContent.trim() && html.querySelector('#imageChoose').textContent.trim(),'initial');
        break;
    }
    case 'full-photo': {
        const full=await card(ui,'full.png','solid',4000,3000);
        let created=0,closed=0,ticks=0;
        const Native=win.Worker;
        win.Worker=class extends Native {
            constructor(...args){super(...args); created++;}
            terminate(){closed++; super.terminate();}
        };
        const ticker=win.setInterval(()=>ticks++,15);
        try {await add(ui,[full]);} finally {win.clearInterval(ticker);}
        ensure(created===1 && closed===1 && ticks>0,'events');
        inspect(await get('full'),ext,{width:4000,height:3000,opaque:true});
        break;
    }
    default: throw Error('controls');
    }
}
