import {add,archive,ensure,pauseLayout,save,shown,submit,waitFor} from './controls.js';
import {card,close,decode,green,inspect,named,paper,probe,raw,red,sample} from './entry.js';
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
    const leaf=()=>card(ui);
    const one=async()=>add(ui,[await leaf()]);
    const empty=()=>{
        ensure(rows().length===0 && !shown(el('imageResults')) && !shown(el('imageHandoff')),'initial');
        ensure(shown(el('imageChoose')) && shown(el('imageSample')) && !el('imageChoose').disabled &&
            el('imageFiles').multiple && !el('imageSettings')?.disabled,'controls');
    };
    if(method) {
        if(item.replace) await example(ui);
        await add(ui,[await card(ui,'a.b.png')],method);
        ensure(rows().length===1 && rows()[0].querySelector('.image-name').textContent==='a.b.png','labels');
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
                rows()[0].querySelector('.image-name').textContent==='leaf.png','active-language');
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
        const a=await card(ui,'reef.png'), b=await card(ui,'reef.jpg','camera');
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
        ensure(calls.includes('image/png'),'recovery');
        inspect(await get(),ext);
        break;
    }
    case 'open-guide': {
        const skip=doc.querySelector('a.skip-link');
        const target=doc.getElementById('mainContent');
        ensure(target && skip.hash==='#mainContent','navigation');
        activate(ui,skip);
        // Firefox can complete the fragment change after click() returns.
        await waitFor(()=>win.location.hash===skip.hash && doc.activeElement===target,'navigation');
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
