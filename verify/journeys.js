import {pages} from './plan.js';
import {requireThat as check,clip,pair,delay} from './controls.js';
import {start,until,layout,equal,held,release,visible} from './entry.js';
const simple='const seats=4';
const cooked='const seats = 4;\n';
const bytes=value=>new TextEncoder().encode(value);
const savedName='trip_formatted.js';
const filename='trip.js';
const upload=(app,s=simple,name=filename)=>app.select([[name,s]]);
const state=app=>app.get('Panel').dataset.state;
const raw=app=>app.get('Source').value;
const formatted=app=>app.get('Result').value;
const busy=app=>['Reading','Busy'].includes(state(app));
const button=app=>!app.get('Copy').disabled && !app.get('Download').disabled;
const idle=async app=>until(()=>!busy(app),'action-timeout');
const editor=app=>app.get('SourceEditor').querySelector('.cm-content');
const snapshot=app=>[raw(app),app.get('SourceName').textContent,formatted(app),app.get('Indent').value,button(app)];
async function result(app,expected){
    await idle(app);
    check(button(app) && formatted(app).length && !visible(app.get('Error')),'preview');
    if(expected!==undefined)equal(formatted(app),expected);
}
function indent(app,value){
    const field=app.get('Indent');
    check(!field.disabled);
    field.value=value;
    field.dispatchEvent(new app.win.Event('change',{bubbles:true}));
    check(field.value===value);
}
function pane(app,which){
    if(!visible(app.get(which+'Pane')))app.click('Show'+which);
    check(visible(app.get(which+'Pane')),'layout');
}
async function type(app,value){
    pane(app,'Source');
    await until(()=>editor(app),'load-timeout');
    const target=editor(app);
    target.focus();
    const input=new app.win.DataTransfer();
    input.setData('text/plain',value);
    const event=new app.win.Event('paste',{bubbles:true,cancelable:true});
    Object.defineProperty(event,'clipboardData',{value:input});
    target.dispatchEvent(event);
    await until(()=>raw(app).length>0 && raw(app).includes(value.slice(0,5)),'selection');
}
async function verifyFile(app,name,value=formatted(app)){
    pane(app,'Result');
    const file=await app.output('Download');
    equal(file.name,name);
    equal(new TextDecoder('utf-8',{fatal:true}).decode(file.bytes),value);
    equal(file.bytes.length,bytes(value).length);
}
async function verifyCopy(app){
    pane(app,'Result');
    const values=clip(app.win);
    app.click('Copy');
    await until(()=>values.length,'copy');
    equal(values,[formatted(app)],'copy');
}
async function matrix(app,item){
    const [input,want]=pair(item.syntax,item.indent);
    indent(app,item.indent);
    if(item.source==='file')upload(app,input);
    else await type(app,input);
    await result(app,want);
    equal(raw(app),input,'selection');
    const expectName=item.source==='file'?savedName:'formatted.js';
    if(item.export==='download')await verifyFile(app,expectName,want);
    else await verifyCopy(app);
}
async function first(frame,id){
    const slot=['plain','early','chosen','controls','menu','guide'].indexOf(id);
    const target=pages[slot===4?1:slot===5?3:0];
    let details;
    const app=await start(frame,{target,early:async a=>{
        const {get,set,doc}=a;
        if(slot===0){
            // Unblock the entry script first. Only that script imports the optional editor.
            await held(1);
            await release(1);
        }
        const gate=slot===0?0:slot+1;
        await held(gate);
        if(slot===5){
            details=doc.querySelectorAll('.tool-guide-item')[1];
            check(!details.open,'initial');
            details.querySelector('summary').click();
            check(details.open,'controls');
        }
        if(slot===4){
            await until(()=>!get('Indent').disabled);
            upload(a);
            await result(a,cooked);
            upload(a,'','nothing.js');
            await idle(a);
            check(visible(get('FileError')),'recovery');
        }
        if(slot===3){
            for(const key of ['Example','Clear','Copy','Download','Indent','ShowSource','ShowResult']){
                check(get(key).disabled,'initial');
            }
            check(!get('Source').disabled && !get('File').disabled && visible(get('Source')),'initial');
        }
        if(slot===1){
            check(!get('Source').disabled && !get('File').disabled && visible(get('Source')),'initial');
            set('Source','const remove=1');
            upload(a,'const unwanted=9','pending.js');
            equal(get('File').files.length,1,'selection');
            set('Source','');
            equal([get('Source').value,get('File').files.length],['',0],'selection');
            upload(a,'const prior=1','old.js');
            equal(get('File').files.length,1,'selection');
            set('Source',simple);
            equal(get('File').files.length,0,'selection');
        }
        if(slot===2){
            set('Source','const prior=2');
            upload(a);
        }
        await release(gate);
    }});
    if(id==='plain'){
        await delay(150);
        check(visible(app.get('Source')) && !editor(app),'recovery');
        app.set('Source',simple);
        await until(()=>formatted(app)===cooked,'preview');
        await verifyCopy(app);
        await verifyFile(app,'formatted.js');
        return;
    }
    if(id==='early'||id==='chosen'){
        await result(app,cooked);
        equal(raw(app),simple);
        await verifyFile(app,id==='early'?'formatted.js':savedName);
        if(id==='early'){
            pane(app,'Source');
            upload(app,'const more=9');
            await result(app,'const more = 9;\n');
            await verifyFile(app,savedName);
        }
    }else{
        await until(()=>app.doc.querySelector('.language-list button[data-lang=de]'),'language-menu');
        if(id==='menu'){
            check(visible(app.get('FileError')) && app.get('FileError').textContent.trim(),'translation');
            equal([raw(app),formatted(app),button(app)],[simple,cooked,true]);
        }
        if(id==='guide')check(details.open,'reset');
        if(id==='controls')check(!app.get('Example').disabled && !app.get('Indent').disabled,'controls');
    }
}
async function interruption(app,id){
    const {win,get,click}=app;
    if(id==='active')return activeFormatting(app);
    const Real=win.Worker;
    const held=[];
    const retry=['old-error','old-output','try-edit'].includes(id);
    win.Worker=class {
        constructor(...args){
            if(held.length>=(retry?2:1))return new Real(...args);
            held.push(this);
        }
        postMessage(data){
            this.request=data;
            this.result=this.onmessage;
            this.failure=this.onerror;
        }
        terminate(){this.stopped=true;}
    };
    try{
        upload(app);
        await until(()=>held[0]?.request,'events');
        check(state(app)==='Busy' && !button(app),'controls');
        if(id==='discard'){
            click('Clear');
            check(held[0].stopped,'reset');
            held[0].result({data:{output:cooked}});
            equal([raw(app),formatted(app),get('SourceName').textContent,button(app)],['','','source.js',false],'reset');
            return;
        }
        if(id!=='timeout')held[0].failure(new win.Event('error'));
        await until(()=>visible(get('Retry')),'recovery');
        equal(state(app),id==='timeout'?'Timeout':'Failed','recovery');
        check(held[0].stopped && raw(app)===simple && !button(app),'recovery');
        click('Retry');
        if(retry){
            await until(()=>held[1]?.request,'events');
            equal(held[1].request.source,simple);
            if(id==='try-edit')await type(app,'/* new */');
            else upload(app,'const now=9','selected.js');
            await result(app);
            const current=snapshot(app);
            check(held[1].stopped && (id==='try-edit'?formatted(app).includes('/* new */'):formatted(app)==='const now = 9;\n'),'recovery');
            if(id==='old-error')held[1].failure(new win.Event('error'));
            else held[1].result({data:{output:'old'}});
            await delay(120);
            equal(snapshot(app),current,'recovery');
            check(!visible(get('Retry')),'reset');
        }else{
            await result(app,cooked);
            await verifyFile(app,savedName,cooked);
        }
    }finally{win.Worker=Real;}
}
async function activeFormatting(app){
    const {get,win}=app;
    const Real=win.Worker;
    let next,delayOutput=false;
    win.Worker=class extends Real{
        set onmessage(fn){
            super.onmessage=event=>{
                if(delayOutput)next=()=>fn(event);
                else fn(event);
            };
        }
    };
    try{
        upload(app,pair('function','4')[0]);
        await result(app);
        delayOutput=true;
        indent(app,'tab');
        await until(()=>next,'events');
        const initial=snapshot(app);
        await app.language('de');
        equal(snapshot(app),initial,'active-language');
        next();
        await result(app,pair('function','tab')[1]);
        await verifyFile(app,savedName);
    }finally{win.Worker=Real;}
}
// Give startup and isolated browser behavior their own documents.
// For consecutive edits use Clear as a visitor does. Keep the whole
// document alive and verify the reset before accepting another task.
let previous;
async function useEditor(frame,item){
    const width=item.source==='input'?1090:390;
    const isolated=['local','manual'].includes(item.id);
    const last=previous;
    previous=undefined;
    if(!last || isolated || last.frame!==frame || last.win.innerWidth!==width){
        const fresh=await start(frame,{width});
        if(!isolated){
            fresh.clipboard=Object.getOwnPropertyDescriptor(fresh.win.navigator,'clipboard');
            previous=fresh;
        }
        return fresh;
    }
    const {get,doc,win,click}=last;
    check(frame.contentDocument===doc && doc.location.pathname===pages[0].path,'navigation');
    await idle(last);
    if(frame.height!=='840'){frame.height=840;await layout();}
    // Switch back while this document still has input. An empty document
    // may follow the normal language link and load a different page.
    if(doc.documentElement.lang.toLowerCase()!=='en')await last.language('en');
    if(last.clipboard)Object.defineProperty(win.navigator,'clipboard',last.clipboard);
    else if(Object.hasOwn(win.navigator,'clipboard'))delete win.navigator.clipboard;
    pane(last,'Source');
    if(!get('Clear').disabled)click('Clear');
    if(get('Indent').value!=='4')indent(last,'4');
    await layout();
    await until(()=>state(last)==='Ready' && get('Clear').disabled &&
        !get('Example').hidden && !get('Example').disabled,'reset');
    equal(snapshot(last),['','source.js','','4',false],'reset');
    check(get('ResultName').textContent==='formatted.js' && get('Copy').disabled &&
        get('Download').disabled && !get('File').files.length &&
        !visible(get('FileError')) && !visible(get('Error')),'reset');
    check(doc.documentElement.lang==='en' && win.innerWidth===width,'reset');
    previous=last;
    return last;
}

export async function run(frame,item){
    const {id}=item;
    if(['plain','early','chosen','menu','guide','controls'].includes(id))return first(frame,id);
    const app=await useEditor(frame,item);
    const {get,doc,win,click,language}=app;
    if(item.syntax)return matrix(app,item);
    if(id==='demo'){
        click('Example');
        await result(app);
        check(raw(app).includes('inventory') || raw(app).includes('item.inStock'),'example');
        check(formatted(app).includes('return items') && formatted(app).endsWith('}\n'),'preview');
        await verifyFile(app,'inventory_formatted.js');
        return;
    }
    if(['retain','style','before','dismiss','rotate','behind','editor'].includes(id)){
        const [input,want]=pair('function','2');
        if(id==='before')indent(app,'2');
        upload(app,input);
        await result(app,id==='before'?want:pair('function','4')[1]);
        if(id==='style'){
            await until(()=>editor(app)?.textContent.includes('mix'),'selection');
            const range=doc.createRange();
            const line=editor(app).querySelector('.cm-line');
            range.selectNodeContents(line);
            editor(app).focus();
            const sel=win.getSelection();
            sel.removeAllRanges();
            sel.addRange(range);
            await layout();
            const selection=sel.toString();
            check(selection.includes('mix'),'selection');
            indent(app,'2');
            await result(app,want);
            equal(raw(app),input);
            equal(sel.toString(),selection,'selection');
            equal(get('SourceName').textContent,filename);
            await verifyFile(app,savedName);
        }else if(id==='retain'){
            const old=snapshot(app);
            await language('de');
            equal(snapshot(app),old,'active-language');
            await verifyCopy(app);
            await verifyFile(app,savedName);
        }else if(id==='dismiss'){
            const old=snapshot(app);
            get('File').dispatchEvent(new win.Event('cancel',{bubbles:true}));
            await layout();
            equal(snapshot(app),old,'selection');
        }else if(id==='rotate'){
            pane(app,'Result');
            const old=snapshot(app);
            for(const [w,h] of [[1100,440],[390,844]]){
                frame.width=w;frame.height=h;
                await layout();await layout();
                equal(snapshot(app),old,'layout');
                check(visible(get('ResultPane')),'layout');
            }
            await verifyFile(app,savedName);
        }else if(id==='behind'){
            check(!visible(get('ResultPane')) && visible(get('SourcePane')),'layout');
            pane(app,'Result');
            await until(()=>get('ResultEditor').querySelector('.cm-content')?.textContent.includes('return n + 3'),'preview');
        }else if(id==='editor'){
            const link=doc.querySelector('a[data-destination=docs]');
            check(visible(link) && link.target==='_blank' && link.href==='https://docs.phcode.dev/docs/Features/beautify-code','navigation');
        }else equal(get('Indent').value,'2','controls');
        return;
    }
    if(id==='names'||id==='signature'||id==='lines'){
        const name=id==='names'?'पृष्ठ_景.js':'desk.js';
        const input=id==='lines'?'const seats=4\r\nconst plan=8\r\n':simple;
        const content=id==='signature'?new Blob([new Uint8Array([239,187,191]),input]):input;
        upload(app,content,name);
        await result(app,id==='lines'?cooked+'const plan = 8;\n':cooked);
        equal(raw(app),input.replaceAll('\r\n','\n'));
        await verifyFile(app,name.slice(0,-3)+'_formatted.js');
        return;
    }
    if(['encoding','blank','space','large','reject'].includes(id)){
        upload(app);
        await result(app,cooked);
        const original=snapshot(app);
        const examples={encoding:new Uint8Array([0x63,0xc3,0x28]),blank:'',space:' \t\n ',reject:'function (',large:'雪'.repeat(87382)};
        upload(app,examples[id],'other.js');
        await idle(app);
        check(visible(get('FileError')) && get('FileError').textContent.trim(),'recovery');
        equal(snapshot(app),original,'recovery');
        await verifyFile(app,savedName,cooked);
        return;
    }
    if(id==='wide'||id==='boundary'){
        const prefix='const wall="',suffix='"';
        const count=(id==='wide'?32000:262144)-prefix.length-suffix.length;
        const content='x'.repeat(count);
        upload(app,prefix+content+suffix);
        await result(app,'const wall =\n    "'+content+'";\n');
        check(doc.documentElement.scrollWidth<=doc.documentElement.clientWidth+1,'overflow');
        await verifyFile(app,savedName);
        if(id==='boundary'){
            // Keep the editor responsive after a maximum-length line with many break points.
            const padded = simple.padEnd(256*1024, ' ');
            upload(app,padded,'spacing.js');
            await result(app,cooked);
            pane(app,'Source');
            await layout();
            const scroller=get('SourceEditor').querySelector('.cm-scroller');
            check(scroller && scroller.scrollWidth>scroller.clientWidth,'overflow');
            upload(app,padded+' ','oversize.js');
            await idle(app);
            check(visible(get('FileError')) && raw(app)===padded,'recovery');
            await verifyFile(app,'spacing_formatted.js',cooked);
        }
        return;
    }
    if(id==='correct'||id==='html'){
        const malformed=id==='correct'?'const test = ]':'<!doctype html><html><body></body></html>';
        upload(app,malformed);
        await idle(app);
        check(!button(app) && raw(app)===malformed && visible(get('Error')) && !formatted(app),'controls');
        upload(app,...(id==='correct'?[simple]:[pair('jsx','4')[0]]));
        await result(app,id==='correct'?cooked:pair('jsx','4')[1]);
        return;
    }
    if(id==='notes'||id==='chain'||id==='invisible'||id==='unicode'||id==='executable'||id==='label'||id==='inert'||id==='template'||id==='json'||id==='repeat'){
        const examples={
            notes:['// a short note\nconst seats=4','// a short note\n'+cooked],
            chain:['const letter=box?.tag??"A"','const letter = box?.tag ?? "A";\n'],
            invisible:['const key="a\u200bb"','const key = "a\u200bb";\n'],
            unicode:['const 旅="🌿"','const 旅 = "🌿";\n'],
            executable:['#!/usr/bin/env node\nconst seats=4','#!/usr/bin/env node\n'],
            label:['({color:"blue",name:"bay"})','({ color: "blue", name: "bay" });\n'],
            inert:['window.sampleTick=52','window.sampleTick = 52;\n'],
            template:['const sheet=css`main{padding:5px}`','padding: 5px;'],
            json:['{"active":true,"items":[1,2]}',null],
            repeat:[simple,cooked]
        };
        const [input,expected]=examples[id];
        upload(app,input);
        await idle(app);
        if(id==='json'){
            check(!button(app) && visible(get('Error')) && !formatted(app),'preview');
            return;
        }
        await result(app);
        if(id==='template'||id==='executable')check(formatted(app).includes(expected),'preview');
        else equal(formatted(app),expected);
        if(id==='inert')check(win.sampleTick===undefined,'events');
        if(id==='repeat'){
            upload(app,cooked);
            await result(app,cooked);
            equal(state(app),'Unchanged');
        }
        return;
    }
    if(id==='tap'){
        for(const key of ['Indent','Example','ShowSource','ShowResult']){
            const rect=get(key).getBoundingClientRect();
            check(rect.width>=44 && rect.height>=44 && rect.left>=-1 && rect.right<=doc.documentElement.clientWidth+1,'layout');
        }
        click('Example');
        await result(app);
        pane(app,'Result');
        for(const key of ['Copy','Download']){
            const rect=get(key).getBoundingClientRect();
            check(rect.width>=44 && rect.height>=44,'layout');
        }
        await verifyCopy(app);
        return;
    }
    if(id==='edit-file'){
        upload(app);
        await result(app,cooked);
        await type(app,'/* note */');
        await result(app);
        check(formatted(app).includes('/* note */') && formatted(app).includes('const seats = 4;'),'selection');
        await verifyFile(app,savedName);
        return;
    }
    if(id==='local'){
        // The language menu appears after the startup translation requests finish.
        await until(()=>doc.querySelector('button.language-option'),'language-menu');
        let count=0;
        win.fetch=async()=>{count++;throw Error('offline');};
        await type(app,simple);
        await result(app,cooked);
        await verifyFile(app,'formatted.js');
        equal(count,0,'events');
        return;
    }
    if(id==='recopy'){
        upload(app);
        await result(app,cooked);
        await verifyCopy(app);
        upload(app,'const seats=12','another.js');
        await result(app,'const seats = 12;\n');
        await verifyCopy(app);
        await verifyFile(app,'another_formatted.js');
        return;
    }
    if(id==='manual'){
        upload(app);
        await result(app,cooked);
        pane(app,'Result');
        clip(win,true);
        const exec=doc.execCommand.bind(doc);
        doc.execCommand=(cmd,...args)=>cmd==='copy'?false:exec(cmd,...args);
        click('Copy');
        await until(()=>[...doc.querySelectorAll('[role="alert"]')].some(el=>visible(el) && el.textContent.trim()),'copy');
        await verifyFile(app,savedName,cooked);
        return;
    }
    if(id==='late'){
        upload(app);
        await result(app,cooked);
        const native=win.File.prototype.arrayBuffer;
        let resume;
        win.File.prototype.arrayBuffer=function(){
            if(this.name!=='later.js')return native.call(this);
            return new Promise(ok=>{resume=()=>ok(native.call(this));});
        };
        try{
            upload(app,'const late=1','later.js');
            check(state(app)==='Reading' && resume,'events');
            upload(app,'const now=7','now.js');
            await result(app,'const now = 7;\n');
            const before=snapshot(app);
            resume();
            await delay(120);
            equal(snapshot(app),before,'recovery');
            await verifyFile(app,'now_formatted.js');
        }finally{win.File.prototype.arrayBuffer=native;}
        return;
    }
    if(['active','discard','try-edit','fail','timeout','old-error','old-output'].includes(id))return interruption(app,id);
    if(id==='localize'){
        upload(app,'let r = ]');
        await idle(app);
        const before=snapshot(app);
        const msg=get('Error').textContent;
        check(msg && !button(app) && visible(get('Error')),'controls');
        await language('de');
        equal(snapshot(app),before,'active-language');
        check(visible(get('Error')) && get('Error').textContent && msg!==get('Error').textContent,'translation');
        return;
    }
    if(item.lang){
        upload(app);
        await result(app,cooked);
        const before=snapshot(app);
        if(item.lang!=='en')await language(item.lang);
        equal(snapshot(app),before,'active-language');
        const copy=(await (await fetch('/strings/translated/pages/tools/javascript-formatter/'+item.lang+'.json')).json()).strings;
        for(const name of ['Clear','Download','Copy']){
            const target=get(name).querySelector('[data-i18n]')||get(name);
            const value=copy[target.dataset.i18n];
            check(value && target.textContent.trim()===value.trim(),'translation');
        }
        await verifyFile(app,savedName,cooked);
        check(doc.documentElement.scrollWidth<=doc.documentElement.clientWidth+1,'overflow');
        return;
    }
    throw Error('initial');
}
