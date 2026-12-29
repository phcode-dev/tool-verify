import {pages,slug} from './plan.js';
import {requireThat as check,chart,delay,clip,pause} from './controls.js';
import {start,until,equal,release,held,visible,layout} from './entry.js';

const sample='/assets/images/tools/image-color-picker-sample.svg';
function picker(a){
    const {get,win,output,click,set,select,ready}=a;
    const buttons=()=>[...get('PaletteList').querySelectorAll('button[aria-pressed]')];
    const colors=()=>buttons().map(el=>el.dataset.color);
    const available=()=>get('Panel').getAttribute('aria-busy')==='false' &&
        !get('DownloadBtn').disabled && colors().length>0;
    const done=async total=>until(()=>available() && (!total||colors().length===total),'preview');
    function change(key,value){
        const control=get(key);
        check(!control.disabled && visible(control));
        control.value=value;
        equal(control.value,String(value),'controls');
        control.dispatchEvent(new win.Event('change',{bubbles:true}));
    }
    async function source(tone='blocks',via){
        const blob=await chart(tone);
        select([['tiles.png',blob]],via);
        await ready();
        if(tone!=='empty'){
            await done();
            equal(get('HexOutput').value,tone==='second'?'#0D3824':'#874C32','preview');
        }
    }
    function at(x,y){
        set('XInput',x);
        set('YInput',y);
        click('SampleCoordinateBtn');
    }
    function choice(){
        return [get('XInput').value,get('YInput').value,get('HexOutput').value,
            get('Dimensions').textContent.replace(/[^0-9]/g,'')];
    }
    const record=()=>[...choice(),...['PaletteSize','PaletteMode','ExportFormat','ExportOutput'].map(k=>get(k).value),
        ...['DownloadBtn','SampleCoordinateBtn','PaletteSize','ExportFormat'].map(k=>get(k).disabled)];
    async function file(){
        const fmt=get('ExportFormat').value;
        const rows=colors();
        check(rows.length>0 && rows.every(color=>/^#[\dA-F]{6}([\dA-F]{2})?$/.test(color)),'preview');
        const value=get('ExportOutput').value;
        if(fmt==='css'){
            const css=rows.map((v,i)=>'  --palette-image-'+(i+1)+': '+v+';').join('\n');
            equal(value,':root {\n'+css+'\n}');
        }else{
            const group={$type:'color'};
            rows.forEach((hex,i)=>group['color-'+(i+1)]={$value:hex});
            equal(JSON.parse(value),{'image-palette':group});
        }
        const download=await output('DownloadBtn');
        equal(download.name,'image-palette.'+fmt);
        equal(new TextDecoder().decode(download.bytes),value+'\n');
    }
    return {...a,done,change,buttons,colors,available,source,at,choice,record,file};
}
function interceptSample(win,task){
    const original=win.fetch.bind(win);
    win.fetch=(resource,options)=>new URL(resource.url||resource,win.location.href).pathname===sample?
        task():original(resource,options);
}
async function initial(frame,id){
    const slot=['guide','loading','absent'].indexOf(id);
    const a=await start(frame,{early:async app=>{
        await held(slot);
        const {get,doc,win}=app;
        if(id==='guide'){
            const item=doc.querySelectorAll('.tool-guide-item')[1];
            const before=item.open;
            item.querySelector('summary').click();
            check(item.open!==before,'controls');
        }else if(id==='absent'){
            interceptSample(win,async()=>new win.Response('',{status:404}));
        }else{
            for(const key of ['ChooseBtn','PasteBtn','RestoreSampleBtn','DownloadBtn']){
                check(get(key).disabled,'initial');
            }
        }
        await release(slot);
    }});
    const p=picker(a);
    if(id==='absent'){
        check(visible(p.get('Error')) && p.get('DownloadBtn').disabled && !p.get('ChooseBtn').disabled,'recovery');
        await p.source();
        await p.file();
    }else{
        await p.done(6);
        check(!p.get('PaletteMode').disabled && !p.get('XInput').disabled,'controls');
        if(id==='guide')check(p.doc.querySelectorAll('.tool-guide-item')[1].open,'reset');
    }
}
// Hold the first real result until a newer extraction starts. Fire the queued
// callback on either side of the second reply, even after a termination request.
async function lateWorker(a,id){
    const {win,source,change,done,colors,record,file}=a;
    await source();
    const Worker=win.Worker;
    const jobs=[];
    win.Worker=class extends win.EventTarget{
        constructor(...args){
            super();
            this.real=new Worker(...args);
            this.real.addEventListener('message',e=>{this.saved=e.data;});
            jobs.push(this);
        }
        postMessage(message,...rest){
            this.count=message.count;
            this.real.postMessage(message,...rest);
        }
        terminate(){
            this.stopped=true;
            this.real.terminate();
        }
        emit(type){
            if(type==='message')this.dispatchEvent(new win.MessageEvent('message',{data:this.saved}));
            else this.dispatchEvent(new win.Event(type));
        }
    };
    try{
        change('PaletteSize','4');
        await until(()=>jobs[0]?.saved,'events');
        change('PaletteSize','8');
        await until(()=>jobs[1]?.saved,'events');
        equal(jobs.map(j=>j.count),[4,8],'events');
        check(jobs[0].stopped && !jobs[1].stopped,'events');
        const previous=()=>jobs[0].emit(({error:'error',decode:'messageerror',settled:'error'})[id]||'message');
        const after=id==='complete'||id==='settled';
        if(!after){
            previous();
            await layout();
            check(!jobs[1].stopped && a.get('DownloadBtn').disabled,'events');
        }
        jobs[1].emit('message');
        await done(8);
        const final=record();
        if(after){
            previous();
            await layout();
        }
        equal(record(),final,'recovery');
        check(colors().length===8 && jobs[1].stopped,'events');
        await file();
    }finally{
        for(const job of jobs)job.terminate();
        win.Worker=Worker;
    }
}
export async function run(frame,item){
    const {id}=item;
    if(['guide','loading','absent'].includes(id))return initial(frame,id);
    const slot=['clipboard','denied'].indexOf(id);
    const options=slot<0?{}:{early:async({win})=>{
        await held(3+slot);
        clip(win);
        await release(3+slot);
    }};
    const a=picker(await start(frame,options));
    const {get,doc,win,click,select,set,ready,done,source,change,buttons,colors,record,choice,file,at,language}=a;
    await done(6);
    const copied=clip(win);
    if(item.mode){
        await source();
        at(5,5);
        const point=choice();
        change('PaletteSize',item.size);
        await done(+item.size);
        change('PaletteMode',item.mode);
        await done(+item.size);
        change('ExportFormat',item.format);
        equal(choice(),point);
        equal(get('HexOutput').value,'#1234AB');
        const original=colors();
        await file();
        const worker=win.Worker;
        try{
            win.Worker=undefined;
            change('PaletteMode',item.mode);
            await done(+item.size);
            equal(colors(),original,'preview');
        }finally{win.Worker=worker;}
        return;
    }
    if(id==='initial'){
        check(!visible(get('PhoenixHandoff')) && !visible(get('Error')),'initial');
        const menu=[...doc.querySelectorAll('.language-selector-btn')].find(visible);
        await until(()=>menu.closest('.language-selector').querySelector('button[data-lang=de]'));
        click(menu);
        click(doc.querySelector('.language-selector.open button[data-lang=de]'));
        await until(()=>frame.contentDocument!==doc && frame.contentDocument?.location.pathname===pages[1].path,'navigation');
        return;
    }
    if(id==='fresh'){
        change('PaletteSize','8');
        await done(8);
        change('PaletteMode','light');
        await done(8);
        change('ExportFormat','json');
        await source();
        equal([get('PaletteSize').value,get('PaletteMode').value,get('ExportFormat').value],['8','light','json']);
        equal(choice().slice(0,3),['80','48','#874C32']);
        await file();
        return;
    }
    if(id==='syntax'||id==='typing'||id==='paint'||id==='outside'){
        if(id==='typing')set('XInput','4');
        if(id==='syntax')change('ExportFormat','json');
        if(id==='outside'){
            at(-1,2);
            check(visible(get('Error')) && get('XInput').getAttribute('aria-invalid')==='true','controls');
        }
        if(id==='paint'){
            const hex=colors()[2];
            click(buttons()[2]);
            await until(()=>copied.includes(hex),'copy');
            equal(get('HexOutput').value,hex);
        }
        const before=record();
        await language('de');
        equal(record(),before,'active-language');
        if(id==='outside')check(visible(get('Error')),'active-language');
        if(id==='paint')check(buttons()[2].getAttribute('aria-pressed')==='true','selection');
        return;
    }
    if(id==='partial'||id==='clear'){
        await source(id==='clear'?'empty':'blocks');
        if(id==='partial'){
            at(1,1);
            equal(get('HexOutput').value,'#0000FF80');
            check(/0\.502/.test(get('RgbOutput').value) && get('SelectedHex').textContent==='#0000FF80','preview');
        }else{
            await until(()=>get('Status').dataset.state==='warning' || get('Status').classList.contains('is-warning'));
            check(!colors().length && get('DownloadBtn').disabled && get('CopyPaletteBtn').disabled,'controls');
            equal(get('HexOutput').value,'#00000000');
        }
        return;
    }
    if(id==='invalid'||id==='replace'){
        await source();
        at(5,5);
        const previous=record();
        if(id==='replace'){
            await source('second');
            equal(choice().slice(0,3),['80','48','#0D3824']);
        }else{
            select([['other.png',new win.Blob(['short'],{type:'image/png'})]]);
            await until(()=>visible(get('Error')),'recovery');
            await ready();
            equal(record(),previous,'recovery');
            await file();
        }
        return;
    }
    if(['keep','rtl','choices','rotate'].includes(id)){
        await source();
        at(5,5);
        const point=choice();
        change('PaletteSize','12');
        await done(12);
        change('PaletteMode','dark');
        await done(12);
        change('ExportFormat','json');
        equal(choice(),point);
        const before=record();
        if(id==='rotate'){
            frame.width=810;
            frame.height=400;
            await layout();
            check(visible(get('Canvas')),'layout');
            frame.width=360;
            frame.height=760;
            await layout();
        }else if(id!=='choices'){
            await language(id==='rtl'?'ar':'de');
            if(id==='rtl')equal(doc.documentElement.dir,'rtl','language');
        }
        equal(record(),before,'active-language');
        await file();
        return;
    }
    if(['late','error','decode','complete','settled'].includes(id))return lateWorker(a,id);
    if(['clipboard','denied','restart','missing'].includes(id)){
        const hold=pause();
        const paste=id==='clipboard'||id==='denied';
        let observed=false;
        const stalled=()=>{observed=true;return hold.promise;};
        if(paste)clip(win,{read:stalled});
        else interceptSample(win,stalled);
        if(!paste)await source();
        click(paste?'PasteBtn':'RestoreSampleBtn');
        await until(()=>observed,'events');
        await source('second');
        const chosen=record();
        const replacement=await chart();
        if(id==='denied')hold.reject(new win.DOMException('No clipboard','NotAllowedError'));
        if(id==='clipboard')hold.resolve([{types:['image/png'],getType:async()=>replacement}]);
        if(id==='restart')hold.resolve(new win.Response(replacement,{headers:{'Content-Type':'image/png'}}));
        if(id==='missing')hold.resolve(new win.Response('',{status:404}));
        await layout();
        await delay(100);
        equal(record(),chosen,'recovery');
        check(!visible(get('Error')) && get('HexOutput').value==='#0D3824','recovery');
        await file();
        return;
    }
    if(id==='manual'){
        clip(win,{writeText:async()=>{throw Error('denied');}});
        const exec=doc.execCommand.bind(doc);
        doc.execCommand=(cmd,...args)=>cmd==='copy'?false:exec(cmd,...args);
        const before=record();
        click('CopyPaletteBtn');
        await until(()=>visible(get('Error')),'copy');
        equal(record(),before,'copy');
        await file();
        return;
    }
    if(id==='local'){
        let requests=0;
        win.fetch=async()=>{requests++;throw Error('offline');};
        await source('second','paste');
        equal(requests,0,'events');
        await file();
        return;
    }
    if(id==='languages'){
        await source();
        const states=record();
        const menu=[...doc.querySelectorAll('.language-selector-btn')].find(visible).closest('.language-selector');
        await until(()=>menu.querySelectorAll('button[data-lang]').length>=37,'language-menu');
        const languages=[...menu.querySelectorAll('button[data-lang]')].map(el=>el.dataset.lang);
        equal(new Set(languages).size,37,'language');
        for(const code of languages){
            if(doc.documentElement.lang.toLowerCase()!==code)await language(code);
            equal(record(),states,'active-language');
            check(doc.documentElement.scrollWidth<=doc.documentElement.clientWidth+1,'overflow');
            const caption=get('SampleCoordinateBtn').textContent.trim();
            check(caption && !caption.includes('IMAGE_COLOR_'),'translation');
        }
        return;
    }
    throw Error('initial');
}
