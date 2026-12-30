import {ok,until,paint,shown,pause,checkTarget} from './controls.js';
import {bytes,images,expect} from './entry.js';

// Apply the actual exported CSS outside the app and measure the visible crop.
async function responsive(ui){
    const container=document.createElement('section'),style=document.createElement('style');
    const preview=document.createElement('div'),pic=new Image();
    const css=await ui.write();
    ok(css.includes('.photo-frame')&&css.includes('overflow: hidden')&&!css.includes('url('),'layer');
    style.textContent=css;
    preview.className='photo-frame';
    container.append(style,preview);
    preview.append(pic);
    document.body.append(container);
    try{
        pic.src='data:image/png;base64,'+images.row.png;
        await until(()=>pic.naturalWidth===96);
        for(const [dir,w] of [['ltr',70],['rtl',20]]){
            container.dir=dir;
            container.style.width=w+'px';
            await paint();
            const outer=preview.getBoundingClientRect(),inside=pic.getBoundingClientRect();
            const scale=inside.width/96;
            const ratio=Math.min(32,w)/32;
            ok(Math.abs(outer.width-32*ratio)<0.1&&Math.abs(outer.height-32*ratio)<0.1,'bounds');
            ok(Math.abs(scale-ratio)<0.01&&Math.abs(inside.height-64*ratio)<0.1,'bounds');
            ok(Math.abs((outer.left-inside.left)/scale-12)<0.15&&Math.abs((outer.top-inside.top)/scale-16)<0.15,'sync');
        }
    }finally{container.remove()}
}

// Synthetic PointerEvents do not own a hardware pointer. Reproduce pointer
// capture for dispatch only; the page calculates movement and cancellation.
function drag(ui,cancel){
    const {get,win,box}=ui;
    const canvas=get('Image'),rect=canvas.getBoundingClientRect();
    const initial=box();
    const saved=new Map();
    let captured;
    for(const [name,fn] of Object.entries({
        setPointerCapture:id=>{captured=id},
        hasPointerCapture:id=>captured===id,
        releasePointerCapture:id=>{if(captured===id)captured=undefined}
    })){
        saved.set(name,Object.getOwnPropertyDescriptor(canvas,name));
        Object.defineProperty(canvas,name,{value:fn,configurable:true});
    }
    const fire=(verb,frac)=>canvas.dispatchEvent(new win.PointerEvent('pointer'+verb,{
        pointerId:13,pointerType:'touch',isPrimary:true,button:0,bubbles:true,
        clientX:rect.left+frac*rect.width,clientY:rect.top+rect.height*0.5
    }));
    try{
        fire('down',0.5);
        ok(captured===13&&get('Download').disabled,'events');
        fire('move',0.75);
        ok(Math.abs(box()[0]-56)<=1,'selection');
        fire(cancel?'cancel':'up',0.75);
        ok(captured===undefined&&!get('Download').disabled,'events');
        if(cancel)expect(box(),initial);
        else ok(Math.abs(box()[0]-56)<=1&&box()[1]===16,'sync');
    }finally{
        for(const [name,desc] of saved)if(desc)Object.defineProperty(canvas,name,desc);else delete canvas[name];
    }
}


// Hold one native read. Clearing or choosing a new file must cancel that read.
async function late(ui,id){
    const {win,choose,click,photo,get,css,files,box}=ui;
    const before=files.length;
    const target=win.File.prototype;
    const prior=Object.getOwnPropertyDescriptor(target,'arrayBuffer');
    const native=target.arrayBuffer;
    let release,entered=false,done=false;
    const latch=new Promise(resolve=>release=resolve);
    target.arrayBuffer=async function(){
        const data=await native.call(this);
        if(this.name==='slow.jpg'){
            entered=true;
            await latch;
            done=true;
        }
        return data;
    };
    try{
        choose(bytes(images.profile),'slow.jpg');
        await until(()=>entered);
        ok(get('Download').disabled&&get('Panel').getAttribute('aria-busy')==='true','initial');
        if(id==='interrupt')click('Clear');else await photo();
        release();
        await until(()=>done);
        await paint();
        if(id==='interrupt')ok(shown(get('Empty'))&&!css()&&get('Download').disabled&&files.length===before,'reset');
        else{
            expect(box(),[16,0,64,64]);
            expect(get('Info').textContent,'96 × 64 px');
            await ui.save();
        }
    }finally{
        release();
        if(prior)Object.defineProperty(target,'arrayBuffer',prior);
        else delete target.arrayBuffer;
    }
}


async function readError(ui){
    const {win,get,choose,done,box,photo,save}=ui;
    const start=box();
    const own=Object.getOwnPropertyDescriptor(win,'createImageBitmap');
    let failed=0;
    Object.defineProperty(win,'createImageBitmap',{configurable:true,value:async()=>{
        failed++;
        throw new win.DOMException('Image unavailable','EncodingError');
    }});
    try{
        choose(bytes(images.col.png),'second.png');
        await done();
        ok(failed>0&&get('Error').textContent===get('MsgDecode').textContent,'recovery');
        expect(box(),start);
        await save();
    }finally{
        if(own)Object.defineProperty(win,'createImageBitmap',own);else delete win.createImageBitmap;
    }
    await photo(images.col.png,'second.png');
    expect(box(),[0,16,64,64]);
    await save('second_cropped.png');
}


async function writeError(ui,id,checkImage){
    const {win,click,get,done,box,save,files,pick}=ui;
    const restorers=[];
    let enabled=true,errors=0,reads=0,late=false,release;
    const latch=new Promise(resolve=>release=resolve);
    const wrap=(obj,name,fn)=>{
        if(!obj||!obj[name])return;
        const old=Object.getOwnPropertyDescriptor(obj,name);
        const next=fn(obj[name]);
        Object.defineProperty(obj,name,{...old,value:next,configurable:true});
        restorers.push(()=>{
            if(old)Object.defineProperty(obj,name,old);else delete obj[name];
        });
    };
    for(const obj of [win.OffscreenCanvasRenderingContext2D?.prototype,win.CanvasRenderingContext2D?.prototype]){
        wrap(obj,'getImageData',read=>function(...args){
            if(!enabled){
                reads++;
                throw Error('Read failed');
            }
            return read.apply(this,args);
        });
    }
    wrap(win.HTMLCanvasElement.prototype,'toBlob',encode=>function(cb,...options){
        errors++;
        if(id!=='outdated')return cb(null);
        encode.call(this,async blob=>{
            late=true;
            await latch;
            cb(blob);
        },...options);
    });
    wrap(win.OffscreenCanvas?.prototype,'convertToBlob',encode=>async function(...args){
        errors++;
        if(id!=='outdated')throw Error('Unavailable');
        const blob=await encode.apply(this,args);
        late=true;
        await latch;
        return blob;
    });
    try{
        if(id==='outdated'){
            click('Download');
            await until(()=>late);
            ok(get('Download').disabled,'controls');
            pick('wide');
            release();
            await paint();
            await pause(100);
            ok(files.length===0&&!get('Download').disabled&&get('Feedback').hidden,'reset');
        }else{
            checkImage(await save(),box());
            ok(errors===1,'events');
            enabled=false;
            click('Download');
            await done();
            ok(errors===2&&reads>0&&files.length===1,'recovery');
            ok(shown(get('Error'))&&get('Error').textContent===get('MsgEncode').textContent,'recovery');
        }
    }finally{
        release();
        for(const restore of restorers.reverse())restore();
    }
    checkImage(await save(),box());
}


async function reports(ui,id,checkImage){
    const {win,get,doc,box,save,photo}=ui;
    // The first language buttons are mounted after the startup dictionary
    // is applied. Observe every request from before the file is selected.
    await until(()=>doc.querySelector('.language-list button.language-option.active'),'load-timeout');
    await paint();
    const info='local-fixture-71362';
    const start=win.performance.now(),requests=[],events=[];
    const saved=Object.getOwnPropertyDescriptor(win,'gtag');
    const record=(...args)=>{
        events.push(args);
        if(id==='optional')throw Error('Unavailable');
    };
    const methods=['fetch','sendBeacon','open'].map((key,i)=>{
        const owner=[win,win.navigator,win.XMLHttpRequest.prototype][i];
        const prev=Object.getOwnPropertyDescriptor(owner,key);
        const original=owner[key];
        if(!original)return ()=>{};
        Object.defineProperty(owner,key,{value:function(...args){
            requests.push(key);
            return original.apply(this,args);
        },configurable:true});
        return ()=>{
            if(prev)Object.defineProperty(owner,key,prev);else delete owner[key];
        };
    });
    // A classic script may declare a writable, non-configurable global function.
    win.gtag=record;
    try{
        await photo(images.row.png,info+'.png');
        checkImage(await save(info+'_cropped.png'),box());
        await paint();
        const analytics=events.filter(a=>a[0]==='event'&&a[2]?.tool_id==='image_cropper');
        ok(analytics.some(a=>a[1]==='tool_engaged')&&analytics.some(a=>a[1]==='tool_success'),'events');
        ok(analytics.every(a=>Object.keys(a[2]).sort().join(',')==='action,tool_id')&&!JSON.stringify(analytics).includes(info),'layer');
        ok(!requests.length&&!win.performance.getEntriesByType('resource').some(e=>e.startTime>=start&&e.name.includes(info)),'layer');
        ok(!doc.location.href.includes(info),'layer');
        for(const k of ['Source','Image','Css','Steps','Info','x','y','width','height'])
            ok(get(k).closest('[data-clarity-mask="true"]'),'layer');
    }finally{
        for(const restore of methods)restore();
        if(saved)Object.defineProperty(win,'gtag',saved);else delete win.gtag;
    }
}

async function exportEvents(ui, id, checkImage) {
    const { doc, win, click, get, save, box, photo, write } = ui;
    const before = win.gtag;
    const events = [];
    const prevent = event => { if (event.target.closest('a')) event.preventDefault(); };
    doc.addEventListener('click', prevent, true);
    win.gtag = (type, key, values) => {
        if (type === 'event' && values?.tool_id === 'image_cropper') events.push([key,values]);
    };
    try {
        if (id === 'personal') {
            click('Example');
            await write();
            const demo = await save('example_cropped.png');
            ok(demo.w === 300 && demo.h === 300 && !shown(get('Learn')) && !events.length, 'events');
            await photo(images.row.png, 'example.png');
            await write();
            checkImage(await save('example_cropped.png'), box());
            ok(events.length === 2 && events[0][0] === 'tool_engaged' && events[0][1].action === 'open' &&
                events[1][0] === 'tool_success' && events[1][1].action === 'copy_css', 'events');
            ok(events.every(([,data]) => Object.keys(data).sort().join() === 'action,tool_id'), 'layer');
            return;
        }
        await photo();
        checkImage(await save(), box());
        const tutorial = get('Learn').querySelector('a');
        const [desktop, web] = doc.querySelectorAll('.tools-cta-actions a');
        ok(shown(tutorial) && tutorial.href === 'https://docs.phcode.dev/docs/tutorials/add-images' &&
           desktop.href === win.location.origin + '/downloads.html' && web.href === 'https://web.phcode.dev/', 'selection');
        events.length = 0;
        for (const action of [web,tutorial,desktop]) action.click();
        ok(events.length === 3 && events.every(([name,data]) => name === 'phoenix_handoff_click' &&
           Object.keys(data).sort().join() === 'destination,surface,tool_id'), 'events');
        ok(events.map(([,data]) => data.surface + '/' + data.destination).join() ===
            'tools_cta/web_app,result_handoff/image_docs,tools_cta/downloads', 'selection');
    } finally {
        doc.removeEventListener('click', prevent, true);
        win.gtag = before;
    }
}

export async function other(ui,id,checkImage){
    if(['personal','project'].includes(id))return exportEvents(ui,id,checkImage);
    if(['interrupt','newer'].includes(id))return late(ui,id);
    if(['optional','local'].includes(id))return reports(ui,id,checkImage);
    const {frame,doc,win,photo,box,pick,get,click,css,type,save,write,choose,done}=ui;
    await photo();
    if(id==='read')return readError(ui);
    if(['save','outdated'].includes(id))return writeError(ui,id,checkImage);
    type('width',32);
    if(['drag','release'].includes(id)){
        for(const k of ['Center','Open','Clear','Download','Steps'])checkTarget(get(k));
        for(const s of ['square','circle','wide','portrait','free'])checkTarget(ui.button(s));
        drag(ui,id==='release');
        checkImage(await save(),box());
        return;
    }
    type('x',12);
    const original=css();
    if(id==='responsive')return responsive(ui);
    const fixed=()=>{
        expect(box(),[12,16,32,32]);
        expect(css(),original);
        ok(get('Info').textContent==='96 × 64 px'&&ui.button('square').getAttribute('aria-pressed')==='true','sync');
    };
    fixed();
    if(id==='switch'){
        for(const lang of ['fr','ar']){
            const choice=()=>doc.querySelector('button.language-option[data-lang="'+lang+'"]:enabled');
            await until(choice,'language-menu');
            choice().click();
            await until(()=>doc.documentElement.lang.toLowerCase()===lang,'language');
            await doc.fonts.ready;
            await paint();
            ok(frame.contentDocument===doc,'navigation');
            fixed();
            checkImage(await save(),box());
        }
    }else if(id==='screen'){
        for(const width of [345,930,373]){
            frame.width=width;
            await until(()=>win.innerWidth===width,'layout');
            await paint();
            ok(doc.documentElement.scrollWidth<=width+1,'bounds');
            fixed();
        }
    }else if(id==='selection'){
        await write(true);
        fixed();
        await write();
    }else if(id==='discard'){
        get('Source').dispatchEvent(new win.Event('cancel',{bubbles:true}));
        fixed();
        choose(bytes(images.motion),'bad.png');
        await done();
        ok(shown(get('Error')),'recovery');
        fixed();
    }else throw Error('browser');
    checkImage(await save(),[12,16,32,32]);
}
