import {slug,pages} from './plan.js';
import {start,until,equal,layout,visible,held,release} from './entry.js';
import {requireThat as check,png,jpeg,scan,gray,ink,srgb,readPdf,expand} from './controls.js';

const isJpg=slug.startsWith('jpg');
const ext=isJpg?'jpg':'png';
const same=(a,b)=>a.length===b.length && a.every((v,i)=>v===b[i]);
const close=(a,b)=>Math.abs(a-b)<0.04;
const text=new TextDecoder('latin1');
const delay=ms=>new Promise(ok=>setTimeout(ok,ms));

function tools(app){
    const {get,select,output,doc,win,ready,click}=app;
    const rows=()=>[...get('List').children];
    const names=()=>rows().map(row=>row.querySelector('.png-pdf-name').textContent);
    const action=(pos,what)=>rows()[pos].querySelector('[data-action="'+what+'"]');
    const state=()=>get('Workbench').dataset.state;
    const valid=()=>state()==='editing' && rows().length && rows().every(el=>el.dataset.state==='ready') && !get('Build').disabled;
    const inputs=()=>['front','back'].map((name,i)=>[name+'.'+ext,app.samples[i]]);
    async function add(files=inputs(),mode){
        const n=rows().length;
        select(files,mode);
        await ready();
        check(valid() && rows().length===n+files.length,'selection');
    }
    function settings(){
        const container=get('Settings').closest('details');
        if(container && !container.open)click(container.querySelector('summary'));
        check(visible(get('Settings')),'controls');
    }
    function set(key,value){
        settings();
        const field=get(key);
        check(!field.disabled && !!field.closest('fieldset'),'controls');
        field.value=String(value);
        check(field.value===String(value),'controls');
        field.dispatchEvent(new win.Event('change',{bubbles:true}));
        check(!visible(get('Download')),'reset');
    }
    async function save(n=rows().length){
        if(state()!=='ready'){
            click('Build');
            await ready();
        }
        check(state()==='ready' && visible(get('Download')),'preview');
        const {bytes,name}=await output('Download');
        equal(name,'images.pdf');
        const pdf=await readPdf(bytes);
        equal(pdf.boxes.length,n);
        check(!text.decode(bytes).includes('Trial message'),'preview');
        return {...pdf,bytes};
    }
    return {...app,rows,names,action,inputs,state,add,valid,settings,set,save};
}

function dimensions(pdf,sizes) {
    equal(pdf.boxes.length,sizes.length);
    for(const [i,[w,h]] of sizes.entries()){
        const [width,height,turn]=pdf.boxes[i];
        check(close(width,w) && close(height,h) && !turn,'bounds');
    }
}
function viewFits(doc){
    const root=doc.documentElement;
    check(root.scrollWidth<=root.clientWidth+1,'overflow');
}
function printCheck(pdf,paper,orientation,margin,white){
    const stock=paper==='letter'?[612,792]:[595.276,841.89];
    const sizes=pdf.media.map(row=>{
        const sideways=orientation==='landscape'||orientation==='auto' && row.width>row.height;
        return sideways?[stock[1],stock[0]]:stock;
    });
    dimensions(pdf,sizes);
    for(const [i,row] of pdf.media.entries()){
        const [w,h]=sizes[i];
        const gap=margin*72/25.4;
        const scale=Math.min((w-2*gap)/row.width,(h-2*gap)/row.height);
        const matrices=[...row.commands.matchAll(/([-\d.]+) 0 0 ([-\d.]+) ([-\d.]+) ([-\d.]+) cm/g)];
        check(matrices.some(m=>close(+m[1],scale*row.width)&&close(+m[2],scale*row.height)),'bounds');
        if(!isJpg){
            const last=matrices.at(-1);
            check(close(+last[3],(w-scale*row.width)/2) && close(+last[4],(h-scale*row.height)/2),'alignment');
            check(row.commands.includes('1 1 1 rg')===white,'preview');
        }
    }
}
async function jpegColor(record,corners){
    const src=URL.createObjectURL(new Blob([record.photo.bytes],{type:'image/jpeg'}));
    try{
        const img=new Image();
        img.src=src;
        await img.decode();
        const canvas=document.createElement('canvas');
        canvas.width=record.width;
        canvas.height=record.height;
        const ctx=canvas.getContext('2d');
        ctx.drawImage(img,0,0);
        let marks='';
        for(const y of [.25,.75])for(const x of [.25,.75]){
            const [r,g,b]=ctx.getImageData(x*canvas.width,y*canvas.height,1,1).data;
            marks+=r>165&&g>165?'Y':r>g&&r>b?'R':g>b?'G':'B';
        }
        equal(marks,corners);
    }finally{URL.revokeObjectURL(src);}
}
async function rotation(app){
    await app.add(Array.from({length:8},(_,i)=>['tile-'+i+'.jpg',jpeg(i+1)]));
    const pdf=await app.save();
    dimensions(pdf,[...Array(4).fill([48,30]),...Array(4).fill([30,48])]);
    const shapes=['RGBY','GRYB','YBGR','BYRG','RBGY','BRYG','YGBR','GYRB'];
    for(const [idx,row] of pdf.media.entries())await jpegColor(row,shapes[idx]);
}
async function samplesIntact(pdf,i,depth=8,components=3,alpha=true,palette=false){
    const {photo,width,height}=pdf.media[i];
    const count=width*height;
    const pixels=await expand(photo.bytes);
    equal(Number(/\/BitsPerComponent\s+(\d+)/.exec(photo.head)?.[1]),depth);
    equal(pixels.length,Math.ceil(width*components*depth/8)*height);
    let unit=components===3?[42,146,186]:[42];
    if(palette)unit=[0];
    if(depth===16)unit=unit.flatMap(c=>[c,7]);
    if(depth<8)unit=[85];
    check(pixels.every((v,p)=>v===unit[p%unit.length]));
    const ref=/\/SMask\s+(\d+)\s+0\s+R/.exec(photo.head);
    equal(!!ref,alpha);
    if(ref){
        const mask=await expand(pdf.streams.get(+ref[1]).bytes);
        equal(mask.length,count*(depth===16?2:1));
        check(mask.every((v,p)=>v===(depth===16 && p%2?7:85)));
    }
}
async function configure(app,id,item){
    const {set,add,save}=app;
    await add();
    const paper=item.paper||(id==='wide'?'letter':'a4');
    const orientation=item.orientation||({tall:'portrait',wide:'landscape',either:'auto',resize:'portrait'})[id];
    const margin=id==='either'?0:10;
    if(id==='resize')await save();
    set('Paper',paper);
    set('Orientation',orientation);
    set('Margins',margin);
    if(!isJpg)set('Background',item.background||'white');
    const pdf=await save();
    printCheck(pdf,paper,orientation,margin,item.background!=='transparent');
    if(id==='resize'){
        set('Paper','letter');
        set('Orientation','landscape');
        printCheck(await save(),'letter','landscape',10,true);
    }
}

// Exercise the page when the translation module wins the race. Mount the published
// markup in a clean same-origin document and start the original modules in sequence.
async function translatedFirst(frame){
    const target=pages.find(p=>p.lang==='de');
    const html=await (await fetch(target.path)).text();
    const dict=(await (await fetch('/strings/translated/pages/tools/'+slug+'/de.json')).json()).strings;
    const original=frame.contentDocument;
    frame.src='/navigation.js';
    await until(()=>frame.contentDocument && frame.contentDocument!==original &&
        frame.contentDocument.readyState==='complete' && frame.contentDocument.location.pathname==='/navigation.js','navigation');
    const doc=frame.contentDocument;
    const parsed=new DOMParser().parseFromString(html,'text/html');
    const main=parsed.querySelector('script[type="module"][src]');
    const translations=parsed.querySelector('link[rel=modulepreload][href*="/i18n-"]');
    check(main && translations,'load-timeout');
    const entry=main.getAttribute('src');
    const first=translations.getAttribute('href');
    for(const script of parsed.querySelectorAll('script:not([type="application/ld+json"])'))script.remove();
    doc.defaultView.history.replaceState(null,'',target.path);
    doc.documentElement.lang=target.lang;
    doc.documentElement.replaceChildren(parsed.head,parsed.body);
    function load(src){
        const url=new URL(src,doc.baseURI);
        check(url.origin===location.origin && url.pathname.startsWith('/assets/'),'navigation');
        return new Promise((ok,no)=>{
            const script=doc.createElement('script');
            script.type='module';
            script.onload=ok;
            script.onerror=()=>no(Error('load-timeout'));
            script.src=url.href;
            doc.head.append(script);
        });
    }
    await load(first);
    await until(()=>doc.querySelector('.language-list button[data-lang=de]'),'language-menu');
    const line=doc.getElementById('pngPdfStatus');
    line.textContent='…';
    await load(entry);
    await until(()=>line.textContent===dict.P2PDF_EMPTY,'translation');
}

async function lateWords(frame){
    for(const [slot,lang] of ['en','fr'].entries()){
        const target=pages.find(p=>p.lang===lang);
        const app=await start(frame,{target});
        await held(slot);
        const line=app.get('Status');
        const initial=line.textContent;
        check(initial && !/P2PDF_/.test(initial) && (lang==='en')===/Choose PNG/.test(initial),'translation');
        if(lang==='en'){
            app.select([['scene.png',await png()]]);
            await app.ready();
            const canvas=app.get('List').querySelector('canvas');
            const label=canvas?.getAttribute('aria-label');
            check(label && /preview/i.test(label) && !/P2PDF_/.test(label),'labels');
        }
        await release(slot);
        await until(()=>app.doc.querySelector('.language-list button[data-lang=de]'),'language-menu');
        if(lang==='fr')equal(line.textContent,initial,'translation');
        else check(!app.get('Build').disabled,'controls');
    }
}

export async function run(frame,item){
    const id=item.id;
    const label={german:'de',bulgarian:'bg',malayalam:'ml'}[id];
    const shape={compact:320,phone:390,tablet:768,desktop:1440,zoom:320}[id];
    const width=label?320:shape||390;
    if(id==='tour'||id==='regional'){
        for(const target of (id==='regional'?pages.filter(p=>p.lang==='pt-br'):pages)){
            const app=await start(frame,{target,width});
            const {doc}=app;
            const alternates=[...doc.querySelectorAll('link[rel=alternate][hreflang]')].map(el=>el.href);
            check(pages.every(p=>alternates.includes('https://phcode.dev'+p.path)),'page-language');
            const schema=[...doc.querySelectorAll('script[type="application/ld+json"]')].flatMap(s=>{
                const json=JSON.parse(s.textContent);return json['@graph']||[json];
            });
            const info=schema.find(n=>n['@type']==='WebApplication');
            check(info && info.inLanguage.toLowerCase()===target.lang &&
                info.name.trim()===doc.querySelector('h1').textContent.trim(),'translation');
            if(id==='regional'){
                await delay(300);
                check(info.name===doc.querySelector('h1').textContent.trim(),'translation');
            }
        }
        return;
    }
    if(id==='early')return translatedFirst(frame);
    if(id==='waiting')return lateWords(frame);
    const startOptions={width,target:pages.find(p=>p.lang===label)};
    const raw=await start(frame,startOptions);
    raw.samples=isJpg?[jpeg(),jpeg(6)]:[await png(),await png(48,80)];
    const a=tools(raw);
    const {doc,win,click,get,select,ready,rows,names,action,state,add,valid,set,save,language,inputs,settings}=a;
    if(id==='cancel-demo'){
        click('Sample');
        await held(2);
        check(state()==='loading' && visible(get('Cancel')) && rows().length===0,'controls');
        click('Cancel');
        await release(2);
        await ready();
        check(state()==='empty' && !get('Choose').disabled,'recovery');
        await add();
        await save(2);
        return;
    }
    if(item.paper || ['resize','wide','tall','either'].includes(id))return configure(a,id,item);
    if(id==='welcome'){
        check(visible(get('Choose')) && visible(get('Sample')) && !visible(get('Handoff')) && state()==='empty' && !visible(get('Download')),'initial');
        check(!win.performance.getEntriesByType('resource').some(e=>e.name.includes('pdf-worker-')),'initial');
        return;
    }
    if(label||shape){
        if(label && !startOptions.target)await language(label);
        if(id==='zoom'||label)doc.documentElement.style.fontSize='200%';
        await add();
        set('Paper','letter');
        set('Orientation','landscape');
        set('Margins',20);
        await doc.fonts.ready;
        await layout();
        viewFits(doc);
        for(const el of [...doc.querySelectorAll('.png-pdf-select-value'),get('Build'),get('Clear')]){
            const rect=el.getBoundingClientRect();
            check(visible(el) && rect.left>=-1 && rect.right<=width+1 &&
                el.scrollWidth<=el.clientWidth+2 && el.scrollHeight<=el.clientHeight+2,'wrapping');
        }
        await save();
        viewFits(doc);
        return;
    }
    if(id==='folder'||id==='clipboard'){
        const named=[['panel.raw',a.samples[0]]];
        await add(named,id==='folder'?'drop':'paste');
        equal(names(),['panel.raw'],'selection');
        dimensions(await save(),[isJpg?[48,30]:[60,36]]);
        return;
    }
    if(id==='rotate'){
        if(isJpg)return rotation(a);
        await add([['turned.png',await png(300,200,{dpi:300,rotate:6})]]);
        const pdf=await save();
        dimensions(pdf,[[48,72]]);
        check(/0 -[\d.]+ [\d.]+ 0 0 [\d.]+ cm/.test(pdf.media[0].commands));
        await samplesIntact(pdf,0);
        return;
    }
    if(id==='keep'||id==='arabic'||id==='surface'){
        await add();
        set('Paper','letter');
        set('Orientation','landscape');
        set('Margins','10');
        if(!isJpg)set('Background','transparent');
        const old=await save();
        const before=names(), label=get('Status').textContent;
        for(const code of id==='arabic'?['ar']:['de','es']){
            await language(code);
            equal(names(),before,'active-language');
            check(get('Paper').value==='letter' && get('Orientation').value==='landscape' && get('Margins').value==='10' &&
                (isJpg||get('Background').value==='transparent') && visible(get('Download')) &&
                label!==get('Status').textContent,'active-language');
            if(code==='ar')check(doc.documentElement.dir==='rtl','page-language');
            check(same(old.bytes,(await save()).bytes),'active-language');
            viewFits(doc);
        }
        return;
    }
    if(id==='next'){
        await add();
        set('Paper','letter');
        set('Orientation','portrait');
        set('Margins','5');
        if(!isJpg)set('Background','transparent');
        await save();
        click('Clear');
        await language('de');
        await add([inputs()[1]]);
        equal(names(),['back.'+ext]);
        check(get('Paper').value==='letter' && get('Margins').value==='5' && get('Orientation').value==='portrait' &&
            (isJpg||get('Background').value==='transparent') && !visible(get('Download')),'reset');
        dimensions(await save(),[[612,792]]);
        return;
    }
    if(id==='interrupt'){
        await add();
        click('Build');
        check(state()==='building','controls');
        click('Cancel');
        await ready();
        await layout();
        check(valid()&&!visible(get('Download')),'recovery');
        await save();
        return;
    }
    if(id==='demo'||id==='pocket'){
        click('Sample');
        await ready();
        check(valid() && rows().length===2,'selection');
        await save(2);
        check(!visible(get('Handoff')),'events');
        select(inputs());
        await ready();
        equal(names(),inputs().map(r=>r[0]),'selection');
        if(id==='pocket'){
            click(action(0,'down'));
            equal(names(),inputs().map(r=>r[0]).reverse());
            select([['damaged.jpg',new Blob(['broken'])]]);
            await ready();
            check(rows()[2].dataset.state==='error' && get('Build').disabled,'recovery');
            click(action(2,'remove'));
            check(valid(),'recovery');
        }
        await save(2);
        check(visible(get('Handoff')),'events');
        return;
    }
    if(id==='single'||id==='nominal'){
        await add([inputs()[0]]);
        if(id==='nominal')set('Margins',5);
        const pdf=await save(1);
        const extra=id==='nominal'?10*72/25.4:0;
        dimensions(pdf,[[60+extra,36+extra]]);
        await samplesIntact(pdf,0);
        return;
    }
    if(id==='paper'||id==='clear'){
        await add([inputs()[0]]);
        set('Background',id==='paper'?'white':'transparent');
        const pdf=await save(1);
        check(pdf.media[0].commands.includes('1 1 1 rg')===(id==='paper'));
        await samplesIntact(pdf,0);
        return;
    }
    if(id==='color'){
        await add([['space.png',await png(44,40,{icc:true,kind:2})]]);
        const pdf=await save();
        const ref=/\/ICCBased\s+(\d+)\s+0\s+R/.exec(pdf.media[0].photo.head);
        check(ref && same(await expand(pdf.streams.get(+ref[1]).bytes),srgb));
        await samplesIntact(pdf,0,8,3,false);
        return;
    }
    if(id==='mask'){
        await add([['tall.png',await png(1300,1832,{rotate:8})]]);
        const pdf=await save();
        dimensions(pdf,[[1374,975]]);
        await samplesIntact(pdf,0);
        return;
    }
    if(id==='depth'){
        const types=[[0,1],[0,16],[3,8],[2,8],[4,8],[6,16],[6,8]];
        const cards=await Promise.all(types.map(async ([kind,depth],i)=>['card-'+i+'.png',await png(32,24,{depth,kind,interlaced:i===6})]));
        await add(cards);
        const pdf=await save();
        for(const [i,[kind,depth]] of types.entries()){
            await samplesIntact(pdf,i,depth,[2,6].includes(kind)?3:1,[3,4,6].includes(kind),kind===3);
        }
        return;
    }
    if(id==='pictures'){
        const files=await Promise.all([104,124,136].map(async (w,i)=>['tile-'+i+'.png',await png(w,88,{gradient:true})]));
        await add(files);
        click(action(2,'up'));
        const pdf=await save();
        equal(pdf.media.map(p=>p.width),[104,136,124]);
        for(const el of pdf.media){
            const rgb=await expand(el.photo.bytes);
            check(rgb.every((v,i)=>{
                const x=Math.floor(i/3)%el.width,y=Math.floor(i/(3*el.width)),col=4*x+1;
                return v===[(col*7+y)%256,(col+y*9)%256,186][i%3];
            }));
        }
        return;
    }
    if(id==='damaged'||id==='isolation'||id==='sniff'){
        const good=['palette.dat',a.samples[0]];
        const rejected=id==='damaged'?[['short.png',await png(44,36,{broken:true})]]:id==='sniff'?[['fake.png',jpeg()]]:
            [['animation.png',await png(48,48,{animated:true})],['noise.png',new Blob(['damaged'])],['huge.png',await png(17000,48,{omitData:true})]];
        select([good,...rejected]);
        await ready();
        check(get('Build').disabled,'controls');
        equal(rows().map(row=>row.dataset.state),['ready',...rejected.map(()=>'error')],'selection');
        for(const file of rejected)click(action(1,'remove'));
        check(valid(),'recovery');
        await save(1);
        return;
    }
    if(id==='volume'){
        const files=Array.from({length:100},(_,i)=>['note-'+i+'.'+ext,a.samples[i%2]]);
        select([...files,inputs()[0]]);
        check(!rows().length && visible(get('Error')),'selection');
        await add(files);
        select([inputs()[0]]);
        check(rows().length===100 && visible(get('Error')),'selection');
        const pdf=await save(100);
        const expected=isJpg?[[48,30],[30,48]]:[[60,36],[36,60]];
        dimensions(pdf,files.map((_,i)=>expected[i%2]));
        return;
    }
    if(id==='names'||id==='local'){
        const name='left <b>trial</b> panel.png';
        await add([[name,a.samples[0]],[name,a.samples[1]]]);
        equal(names(),[name,name]);
        for(const row of rows()){
            const label=row.querySelector('.png-pdf-name');
            check(!label.children.length && label.closest('[data-clarity-mask=true]') && row.querySelector('img,canvas').closest('[data-clarity-mask=true]'),'controls');
        }
        const pdf=await save(2);
        dimensions(pdf,[[60,36],[36,60]]);
        check(!text.decode(pdf.bytes).includes('panel.png') &&
            !win.performance.getEntriesByType('resource').some(p=>p.name.includes('panel.png')),'events');
        return;
    }
    if(id==='remove'||id==='reset'){
        await add();
        await save();
        if(id==='remove'){
            click(action(0,'remove'));
            check(!visible(get('Download')) && valid(),'reset');
            dimensions(await save(),[[36,60]]);
            click('Clear');
            check(state()==='empty' && !rows().length && !visible(get('Download')),'reset');
        }else{
            for(const [key,value] of [['Paper','letter'],['Orientation','landscape'],['Margins','5'],['Background','transparent']]){
                set(key,value);
                await save();
            }
            printCheck(await save(),'letter','landscape',5,false);
        }
        return;
    }
    if(id==='discard'||id==='skip'){
        select(id==='skip'?inputs():[inputs()[0]]);
        check(rows()[0].dataset.state==='loading','controls');
        if(id==='skip'){
            click(action(0,'remove'));
            await ready();
            equal(names(),['back.png'],'selection');
            dimensions(await save(1),[[36,60]]);
        }else{
            click('Cancel');
            await ready();
            check(rows()[0].dataset.state==='stopped' && get('Build').disabled,'controls');
            click(action(0,'retry'));
            await ready();
            await save(1);
            select([inputs()[1]]);
            click('Clear');
            await layout();
            check(state()==='empty' && !rows().length && !visible(get('Download')),'reset');
        }
        return;
    }
    if(id==='oversize'||id==='capacity'){
        const piece=new Blob([new Uint8Array(1024*1024)]);
        const big=new Blob(Array(50).fill(piece),{type:'image/png'});
        if(id==='oversize'){
            select([inputs()[0],['large.png',new Blob([big,'x'])]]);
            await ready();
            equal(rows().map(r=>r.dataset.state),['ready','error'],'selection');
            check(!visible(action(1,'retry')) && get('Build').disabled,'controls');
            click(action(1,'remove'));
            await save();
        }else{
            await add([inputs()[0]]);
            const pdf=await save();
            select(Array.from({length:4},(_,n)=>[n+'.png',big]));
            check(visible(get('Error')) && rows().length===1 && visible(get('Download')),'selection');
            check(same(pdf.bytes,(await save()).bytes));
        }
        return;
    }
    if(id==='area'||id==='boundary'){
        const sheet=await png(6000,4000,{kind:0,depth:1});
        await add([['large.png',sheet]]);
        if(id==='boundary'){
            let count=0;
            const timer=win.setInterval(()=>count++,5);
            try{
                const pdf=await save(1);
                dimensions(pdf,[[4500,3000]]);
                check(count>0 && pdf.media[0].width===6000 && pdf.media[0].height===4000,'events');
                await samplesIntact(pdf,0,1,1,false);
            }finally{win.clearInterval(timer);}
        }else{
            await add([['second.png',sheet]]);
            select([inputs()[0]]);
            await ready();
            equal(rows().map(r=>r.dataset.state),['ready','ready','error'],'bounds');
            click(action(1,'remove'));
            if(visible(action(1,'retry')))click(action(1,'retry'));
            await ready();
            check(valid(),'recovery');
            equal(names(),['large.png','front.png']);
        }
        return;
    }
    if(id==='again'){
        const Native=win.Worker;
        let calls=0;
        win.Worker=class extends Native{
            constructor(...args){
                if(!calls++)throw new win.DOMException('Temporarily unavailable','InvalidStateError');
                super(...args);
            }
        };
        try{
            select([inputs()[0]]);
            await ready();
            check(calls===1 && rows()[0].dataset.state==='error' && visible(action(0,'retry')),'recovery');
            click(action(0,'retry'));
            await ready();
            check(calls>=2 && valid(),'recovery');
            await save(1);
        }finally{win.Worker=Native;}
        return;
    }
    if(id==='append'){
        const Native=win.Worker, create=win.URL.createObjectURL, revoke=win.URL.revokeObjectURL;
        const live=new Set(),running=new Set();
        let peak=0,uris=0;
        win.URL.createObjectURL=function(value){
            const uri=create.call(this,value);
            live.add(uri);
            uris++;
            return uri;
        };
        win.URL.revokeObjectURL=function(uri){live.delete(uri);revoke.call(this,uri);};
        win.Worker=class extends Native{
            postMessage(data,...args){
                running.add(data.jobId);
                peak=Math.max(peak,running.size);
                const done=event=>{
                    if(event.data.jobId!==data.jobId || event.data.type==='progress')return;
                    running.delete(data.jobId);
                    this.removeEventListener('message',done);
                };
                this.addEventListener('message',done);
                return super.postMessage(data,...args);
            }
        };
        try{
            await add();
            await add([['more.png',a.samples[1]]]);
            await save(3);
            click('Clear');
            check(peak===1 && !running.size && uris>=4 && !live.size,'reset');
        }finally{
            win.Worker=Native;
            win.URL.createObjectURL=create;
            win.URL.revokeObjectURL=revoke;
        }
        return;
    }
    if(['place','keys','tap','buttons','slide','card','title','status','edge','edit','abandon','return','swipe','hold'].includes(id)){
        const many=id==='edge';
        if(many)await add(Array.from({length:12},(_,i)=>['frame-'+i+'.png',a.samples[i%2]]));
        else await add();
        const list=get('List');
        const first=rows()[0],second=rows()[1], before=names();
        const key=value=>first.dispatchEvent(new win.KeyboardEvent('keydown',{key:value,bubbles:true,cancelable:true}));
        const stable=id==='abandon'||id==='return'||id==='swipe';
        const original=stable||id==='slide'?await save():null;
        list.scrollIntoView({block:many?'start':'center',behavior:'instant'});
        await layout();
        const rect=first.getBoundingClientRect(), target=second.getBoundingClientRect();
        const x=rect.left+rect.width/2,y=rect.top+rect.height/2;
        const end=target.top+target.height*0.8;
        const active=()=>list.classList.contains('is-reordering');
        const reset=()=>!active()&&!list.querySelector('.is-reordering,.is-drop-after,.is-drop-before');
        function point(node,kind,px,py){
            const event=new win.PointerEvent(kind,{bubbles:true,cancelable:true,isPrimary:true,
                pointerType:'mouse',pointerId:73,button:0,buttons:kind==='pointerup'?0:1,clientX:px,clientY:py});
            node.dispatchEvent(event);
        }
        function touch(phase,py){
            const event=new win.Event('touch'+phase,{bubbles:true,cancelable:true});
            const pt={clientX:x,clientY:py,identifier:45};
            Object.defineProperties(event,{touches:{value:['end','cancel'].includes(phase)?[]:[pt]},changedTouches:{value:[pt]}});
            first.dispatchEvent(event);
            return event.defaultPrevented;
        }
        if(id==='tap'||id==='buttons'){
            const button=action(0,'down');
            point(button,'pointerdown',x,y);
            check(!active() && !button.disabled,'controls');
            point(button,'pointerup',x,y);
            click(button);
            check(first===rows()[1] && reset(),'events');
        }else if(id==='place'||id==='keys'){
            first.focus();
            if(id==='place'){
                key('Enter');key('ArrowDown');key('Escape');
                equal(names(),before,'reset');
                check(reset() && doc.activeElement===first,'controls');
            }
            key(' ');key(id==='place'?'End':'ArrowDown');key('Enter');
            check(reset() && first===rows()[1] && doc.activeElement===first,'controls');
        }else if(id==='hold'||id==='swipe'){
            if(id==='swipe'){
                touch('start',y);
                check(!touch('move',y+25) && !active(),'events');
                touch('end',y+25);
            }
            touch('start',y);
            await until(active,'events');
            check(touch('move',end),'events');
            touch(id==='swipe'?'cancel':'end',end);
        }else{
            // Synthetic pointers cannot own native capture. Only supply that boundary for pointer 73.
            const native=list.setPointerCapture;
            let captured=false;
            list.setPointerCapture=function(id){
                if(id===73)captured=true;
                else return native.call(this,id);
            };
            const node=id==='title'?first.querySelector('.png-pdf-name'):id==='status'?
                first.querySelector('.png-pdf-message'):id==='slide'?first.querySelector('canvas'):first;
            const drag=to=>{
                captured=false;
                point(node,'pointerdown',x,y);
                point(list,'pointermove',x,to);
                check(captured && active(),'events');
            };
            try{
                if(id==='edge'){
                    const start=win.scrollY;
                    const edge=win.innerHeight-12;
                    drag(edge);
                    await until(()=>win.scrollY>start+16,'layout');
                    point(list,'pointerup',x,edge);
                    const frozen=win.scrollY;
                    await layout();
                    check(reset() && frozen===win.scrollY && names()[0]!==before[0],'layout');
                    const out=await save();
                    equal(out.boxes.map(b=>b[0]),names().map(n=>parseInt(n.split('-')[1],10)%2?36:60));
                    return;
                }
                drag(end);
                if(id==='abandon'){
                    key('Escape');
                    check(reset(),'reset');
                    drag(end);
                    point(list,'pointercancel',x,end);
                    check(reset(),'reset');
                    drag(end);
                    point(list,'pointerup',-20,end);
                }else if(id==='edit'){
                    select([['added.png',a.samples[0]]]);
                    await ready();
                    equal(names(),[...before,'added.png']);
                    check(reset() && valid(),'reset');
                    drag(end);
                    click('Clear');
                    check(reset() && state()==='empty','reset');
                    return;
                }else{
                    point(list,'pointerup',x,id==='return'?y:end);
                }
            }finally{delete list.setPointerCapture;}
        }
        check(reset(),'reset');
        if(stable){
            equal(names(),before,'selection');
            check(visible(get('Download')) && same(original.bytes,(await save()).bytes),'reset');
        }else{
            equal(names(),before.reverse(),'selection');
            check(!visible(get('Download')),'reset');
            dimensions(await save(),[[36,60],[60,36]]);
        }
        return;
    }
    if(['system','declined','portable'].includes(id)){
        const native=win.Worker;
        let refusals=0;
        if(id!=='system'){
            win.Worker=class extends Worker{
                constructor(path,options){
                    check(new URL(path).pathname===pages[0].encoderTrial,'controls');
                    super('/encoder-check.js',options);
                    this.addEventListener('message',e=>{if(e.data?.type==='trial-declined')refusals++;});
                }
            };
        }
        try{
            if(id==='declined'){
                await add([['turned.jpg',jpeg(6)]]);
                const pdf=await save(1);
                dimensions(pdf,[[30,48]]);
                await jpegColor(pdf.media[0],'BRYG');
            }else{
                await add([['sunrise.jpg',jpeg(1,scan)],['shadow.jpg',jpeg(1,gray)],['ink.jpg',jpeg(1,ink)]]);
                const pdf=await save(3);
                dimensions(pdf,[[48,30],[48,30],[48,30]]);
                await jpegColor(pdf.media[0],'RGBY');
                await jpegColor(pdf.media[2],'RGBY');
                check(pdf.media.every(row=>row.photo.head.includes('DCTDecode')));
            }
            if(id!=='system')check(refusals>=2,'events');
        }finally{win.Worker=native;}
        return;
    }

    throw Error('initial');
}
