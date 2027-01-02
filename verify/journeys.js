import {pages} from './plan.js';
import {requireThat as check,clip,pair,delay} from './controls.js';
import {start,until,layout,equal,held,release,visible} from './entry.js';
const [simple,cooked]=pair('rule','2');
const bytes=value=>new TextEncoder().encode(value);
const savedName='trip_formatted.css';
const filename='trip.css';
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
    const expectName=item.source==='file'?savedName:'formatted.css';
    if(item.export==='download')await verifyFile(app,expectName,want);
    else await verifyCopy(app);
}
async function first(frame,id){
    const slot=['plain','early','chosen','controls','guide'].indexOf(id);
    const target=slot===4?pages.find(p=>p.lang==='fr'):pages[0];
    let details;
    const app=await start(frame,{target,early:async a=>{
        const {get,set,doc}=a;
        if(slot===0){
            // Unblock the entry script first. Only that script imports the optional editor.
            await held(7);
            await release(7);
        }
        const gate=slot===0?6:slot+7;
        await held(gate);
        if(slot===4){
            details=doc.querySelectorAll('.tool-guide-item')[1];
            check(!details.open,'initial');
            details.querySelector('summary').click();
            check(details.open,'controls');
        }
        if(slot===3){
            for(const key of ['Example','Clear','Copy','Download','Indent','ShowSource','ShowResult']){
                check(get(key).disabled,'initial');
            }
            check(!get('Source').disabled && !get('File').disabled && visible(get('Source')),'initial');
        }
        if(slot===1){
            check(!get('Source').disabled && !get('File').disabled && visible(get('Source')),'initial');
            set('Source','.earlier{margin:0}');
            upload(a,'.earlier{margin:0}','pending.css');
            equal(get('File').files.length,1,'selection');
            set('Source','');
            equal([get('Source').value,get('File').files.length],['',0],'selection');
            upload(a,'.earlier{margin:0}','old.css');
            equal(get('File').files.length,1,'selection');
            set('Source',simple);
            equal(get('File').files.length,0,'selection');
        }
        if(slot===2){
            set('Source','.earlier{margin:0}');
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
        await verifyFile(app,'formatted.css');
        return;
    }
    if(id==='early'||id==='chosen'){
        await result(app,cooked);
        equal(raw(app),simple);
        await verifyFile(app,id==='early'?'formatted.css':savedName);
        if(id==='early'){
            pane(app,'Source');
            upload(app,'.b{order:9}');
            await result(app,'.b {\n  order: 9;\n}\n');
            await verifyFile(app,savedName);
        }
    }else{
        await until(()=>app.doc.querySelector('.language-list button[data-lang=de]'),'language-menu');
        if(id==='guide')check(details.open,'reset');
        if(id==='controls')check(!app.get('Example').disabled && !app.get('Indent').disabled,'controls');
    }
}

async function optional(frame,index){
    const app=await start(frame,{early:async a=>{
        await held(2+index);
        await release(2+index);
        await held(4+index);
        await release(4+index);
        await held(index);
        if(index===0)await release(index);
        await until(()=>!a.get('Example').disabled);
        upload(a);
        await result(a,cooked);
        await verifyFile(a,savedName,cooked);
        if(index===1)await release(index);
    }});
    equal(formatted(app),cooked);
}
async function interrupted(app,id){
    const {get,win,click}=app;
    const Native=win.Worker;
    let worker;
    win.Worker=class {
        constructor(...args){
            if(worker)return new Native(...args);
            worker=this;
        }
        postMessage(request){this.value=request;this.reply=this.onmessage;this.stop=this.onerror;}
        terminate(){this.closed=true;}
    };
    try {
        upload(app);
        await until(()=>worker?.value,'events');
        check(!button(app)&&state(app)==='Busy','recovery');
        if(id==='discard'||id==='newest'){
            if(id==='discard')click('Clear');
            else{
                const [next,want]=pair('path','2');
                upload(app,next,'current.css');
                await result(app,want);
            }
            check(worker.closed,'reset');
            const current=snapshot(app);
            worker.reply({data:{output:'expired'}});
            await delay(120);
            equal(snapshot(app),current,'recovery');
            if(id==='discard')equal([raw(app),formatted(app),button(app)],['','',false]);
            else await verifyFile(app,'current_formatted.css',pair('path','2')[1]);
            return;
        }
        if(id==='fail')worker.stop(new win.Event('error'));
        await until(()=>visible(get('Retry')),'recovery');
        equal(state(app),id==='timeout'?'Timeout':'Failed');
        check(worker.closed&&!button(app)&&raw(app)===simple,'recovery');
        click('Retry');
        await result(app,cooked);
        await verifyFile(app,savedName,cooked);
    }finally{win.Worker=Native;}
}

function targets(app,items) {
    const edge=app.doc.documentElement.clientWidth;
    for(const item of items){
        const b=app.get(item).getBoundingClientRect();
        check(b.width>=44 && b.height>=44 && b.x>=-1 && b.right<=edge+1,'layout');
    }
}

// Each startup and browser failure needs a new document. Use the visitor's
// Clear action between ordinary edits, and check it before the next input.
let session;
async function visit(frame,item) {
    const width=item.source==='input'?1090:390;
    const isolated=['manual','local','discard','fail','timeout','newest'].includes(item.id);
    const app=session;
    session=undefined;
    if (!app || isolated || app.frame!==frame || app.initialWidth!==width) {
        const fresh=await start(frame,{width});
        if(!isolated) {
            fresh.initialWidth=width;
            fresh.initialClipboard=Object.getOwnPropertyDescriptor(fresh.win.navigator,'clipboard');
            session=fresh;
        }
        return fresh;
    }

    const {get,win,doc,click}=app;
    check(frame.contentDocument===doc && doc.location.pathname===pages[0].path,'navigation');
    await idle(app);
    if (frame.width!==String(width)||frame.height!=='840') {
        frame.width=width;
        frame.height=840;
        await layout();
    }
    if(doc.documentElement.lang.toLowerCase()!=='en')await app.language('en');
    if(app.initialClipboard)Object.defineProperty(win.navigator,'clipboard',app.initialClipboard);
    else if(Object.hasOwn(win.navigator,'clipboard'))delete win.navigator.clipboard;
    pane(app,'Source');
    if(!get('Clear').disabled)click('Clear');
    if(get('Indent').value!=='2')indent(app,'2');
    await layout();
    await until(()=>state(app)==='Ready' && get('Clear').disabled &&
        !get('Example').disabled && !get('Example').hidden,'reset');
    equal(snapshot(app),['','source.css','','2',false],'reset');
    check(get('ResultName').textContent==='formatted.css' && !get('File').files.length &&
        get('Download').disabled && get('Copy').disabled && !visible(get('Error')) &&
        !visible(get('FileError')) && !visible(get('Retry')),'reset');
    check(win.innerWidth===width && doc.documentElement.lang==='en','reset');
    session=app;
    return app;
}

export async function run(frame,item){
    const {id}=item;
    if (id==='optional-no'||id==='optional-wait')return optional(frame,id==='optional-no'?0:1);
    if(['plain','early','chosen','guide','controls'].includes(id))return first(frame,id);
    const app=await visit(frame,item);
    const {get,doc,win,click,language}=app;
    if(item.syntax)return matrix(app,item);
    if (id==='portable-output') {
        const sizes=[
            ['u'.repeat(251),'u'.repeat(56)+'_formatted'],
            ['種'.repeat(83)+'nv','種'.repeat(56)+'_formatted']
        ];
        check(sizes.every(([stem])=>bytes(stem+'.css').length===255),'selection');
        const names=[
            ...sizes,
            ['edit\u202edone','edit_done_formatted'],
            ['AUX.item','formatted'],
            ['....draft','draft_formatted'],
            ['É'.repeat(55)+'🌿notes','É'.repeat(55)+'🌿_formatted'],
            ['.release:2027?','release_2027__formatted'],
            ['trailing...','trailing_formatted'],
            ['guide','guide_formatted']
        ];
        for(const [input,output] of names) {
            pane(app,'Source');
            const name=input+'.css';
            upload(app,simple,name);
            await result(app,cooked);
            equal(raw(app),simple);
            equal(get('SourceName').textContent,name);
            equal(get('ResultName').textContent,output+'.css');
            await verifyFile(app,output+'.css',cooked);
        }
        return;
    }
    if (id==='narrow-views') {
        await doc.fonts.ready;
        upload(app);
        await result(app,cooked);
        pane(app,'Source');
        const first=get('File').closest('label');
        for(const [width,height] of [[390,765],[345,384],[320,620],[375,653],[830,380]]) {
            frame.width=width;frame.height=height;
            await layout();
            await until(()=>win.innerWidth===width&&win.innerHeight===height,'layout');
            for(const tab of ['Result','Source']) {
                win.scrollTo({top:0,behavior:'instant'});
                await layout();
                click('Show'+tab);
                await layout();
                const area=get(tab+'Frame').getBoundingClientRect();
                check(visible(get(tab+'Pane')) && area.top>=0 && area.top+90<=height+1,'layout');
                check(get('Show'+tab).getAttribute('aria-selected')==='true','layout');
                if(height>=600) {
                    const toolbar=first.getBoundingClientRect();
                    const hit=doc.elementFromPoint(toolbar.left+toolbar.width*.33,toolbar.top+toolbar.height*.45);
                    check(toolbar.top>=-1 && toolbar.bottom<=height && first.contains(hit),'layout');
                }
                equal([raw(app),formatted(app)],[simple,cooked],'layout');
            }
        }
        await verifyFile(app,savedName,cooked);
        return;
    }
    if(id==='demo'){
        click('Example');
        await result(app);
        check(raw(app).includes('.card') && formatted(app).includes('gap: 12px;'),'example');
        await verifyFile(app,'cards_formatted.css');
        return;
    }
    if(['retain','style','before','dismiss','rotate','behind','editor'].includes(id)){
        const [input,want]=pair('rule','4');
        if(id==='before')indent(app,'4');
        upload(app,input);
        await result(app,id==='before'?want:pair('rule','2')[1]);
        if(id==='style'){
            await until(()=>editor(app)?.textContent.includes('rail'),'selection');
            const range=doc.createRange();
            const line=editor(app).querySelector('.cm-line');
            range.selectNodeContents(line);
            editor(app).focus();
            const sel=win.getSelection();
            sel.removeAllRanges();
            sel.addRange(range);
            await layout();
            const selection=sel.toString();
            check(selection.includes('rail'),'selection');
            indent(app,'4');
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
            await until(()=>get('ResultEditor').querySelector('.cm-content')?.textContent.includes('display: flex'),'preview');
        }else if(id==='editor'){
            const link=doc.querySelector('a[data-destination=docs]');
            check(visible(link) && link.target==='_blank' && link.href==='https://docs.phcode.dev/docs/Features/beautify-code','navigation');
        }else equal(get('Indent').value,'4','controls');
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
    if(id==='local'){
        // The language menu appears after the startup translation requests finish.
        await until(()=>doc.querySelector('button.language-option'),'language-menu');
        let count=0;
        win.fetch=async()=>{count++;throw Error('offline');};
        await type(app,simple);
        await result(app,cooked);
        await verifyFile(app,'formatted.css');
        equal(count,0,'events');
        return;
    }

    if(['discard','fail','timeout','newest'].includes(id))return interrupted(app,id);
    if(id==='tap'){
        await language('ar');
        check(doc.documentElement.dir==='rtl','language');
        targets(app,['ShowSource','ShowResult','Indent','File','Example']);
        click('Example');
        await result(app);
        pane(app,'Result');
        targets(app,['Copy','Download']);
        await verifyCopy(app);
        return;
    }
    if(id==='learn'){
        const details=doc.querySelectorAll('.tool-guide-item');
        check(details.length>1,'controls');
        const summary=details[1].querySelector('summary');
        const before=details[1].open;
        click(summary);
        check(details[1].open!==before,'controls');
        click(summary);
        equal(details[1].open,before);
        return;
    }
    if(id==='names'||id==='signature'){
        const name=id==='names'?'तट_景.css':'alpha.css';
        const content=id==='signature'?new Blob([new Uint8Array([239,187,191]),simple]):simple;
        upload(app,content,name);
        await result(app,cooked);
        equal(raw(app),simple);
        await verifyFile(app,name.slice(0,-4)+'_formatted.css',cooked);
        return;
    }
    if(['encoding','large','reject'].includes(id)){
        upload(app);
        await result(app,cooked);
        const prior=snapshot(app);
        const bits={encoding:new Uint8Array([0x63,0xc3,0x28]),reject:'.broken{',large:'壁'.repeat(87382)};
        upload(app,bits[id],'other.css');
        await idle(app);
        check(visible(get('FileError')) && get('FileError').textContent.trim(),'recovery');
        equal(snapshot(app),prior,'recovery');
        await verifyFile(app,savedName,cooked);
        return;
    }
    if(id==='wide'||id==='boundary'){
        const begin='.panel{content:"',end='"}';
        const inner='p'.repeat((id==='wide'?21260:262144)-begin.length-end.length);
        const input=begin+inner+end;
        const output='.panel {\n  content: "'+inner+'";\n}\n';
        upload(app,input);
        await result(app,output);
        equal(raw(app),input);
        check(doc.documentElement.scrollWidth<=doc.documentElement.clientWidth+1,'overflow');
        await verifyFile(app,savedName,output);
        if(id==='boundary'){
            upload(app,input+' ','over.css');
            await idle(app);
            check(visible(get('FileError')),'bounds');
            await verifyFile(app,savedName,output);
        }
        return;
    }
    if(id==='correct'){
        const invalid='#column{font:2em';
        upload(app,invalid);
        await idle(app);
        check(!button(app)&&raw(app)===invalid&&visible(get('Error'))&&!formatted(app),'recovery');
        upload(app);
        await result(app,cooked);
        return;
    }
    if(id==='file-indent'){
        upload(app);
        await result(app,cooked);
        indent(app,'tab');
        await result(app,pair('rule','tab')[1]);
        const [src,expected]=pair('feature','tab');
        upload(app,src,'upgrade.css');
        await result(app,expected);
        equal(get('Indent').value,'tab');
        await verifyFile(app,'upgrade_formatted.css',expected);
        return;
    }
    if(id==='late'){
        upload(app);
        await result(app,cooked);
        const native=win.File.prototype.arrayBuffer;
        let resume;
        win.File.prototype.arrayBuffer=function(){
            if(this.name!=='waiting.css')return native.call(this);
            return new Promise(ok=>{resume=()=>ok(native.call(this));});
        };
        try{
            upload(app,'.stale{order:9}','waiting.css');
            check(state(app)==='Reading'&&resume,'events');
            upload(app,'.last{order:7}','selected.css');
            await result(app,'.last {\n  order: 7;\n}\n');
            const before=snapshot(app);
            resume();
            await delay(100);
            equal(snapshot(app),before,'recovery');
            await verifyFile(app,'selected_formatted.css');
        }finally{win.File.prototype.arrayBuffer=native;}
        return;
    }
    if(id==='optional-yes'){
        await type(app,simple);
        await result(app,cooked);
        await verifyCopy(app);
        return;
    }
    if(id==='fallback'||id==='reference'||id==='import'){
        const samples={
            fallback:['.sample{color:red;color:var(--notice,blue)}','.sample {\n  color: red;\n  color: var(--notice, blue);\n}\n'],
            reference:['.rail{display:flex}/*# sourceMappingURL=base.css.map */', 'sourceMappingURL=base.css.map'],
            import:['@import "./theme.css";.rail{display:flex}', '@import "./theme.css";']
        };
        const [input,expected]=samples[id];
        const before=win.performance.getEntriesByType('resource').length;
        upload(app,input);
        await result(app);
        if(id==='fallback')equal(formatted(app),expected);
        else check(formatted(app).includes(expected)&&formatted(app).includes(cooked.trimEnd()),'preview');
        const during=win.performance.getEntriesByType('resource').slice(before);
        check(!during.some(r=>/theme\.css|base\.css\.map/.test(r.name)),'events');
        await verifyFile(app,savedName);
        return;
    }
    if(['dense','twice','restyle'].includes(id)){
        const sheet='.x{margin:0}.x>span{color:teal;padding:8px}';
        const expected='.x {\n  margin: 0;\n}\n.x > span {\n  color: teal;\n  padding: 8px;\n}\n';
        upload(app,sheet);
        await result(app,expected);
        await verifyCopy(app);
        if(id==='twice'){
            upload(app,formatted(app),'double.css');
            await result(app,expected);
            await verifyFile(app,'double_formatted.css',expected);
        }
        if(id==='restyle'){
            const before=new win.CSSStyleSheet(), after=new win.CSSStyleSheet();
            before.replaceSync(sheet);
            after.replaceSync(formatted(app));
            equal([...after.cssRules].map(r=>r.cssText),[...before.cssRules].map(r=>r.cssText),'css');
            await verifyFile(app,savedName,expected);
        }
        return;
    }
    if(item.lang){
        upload(app);
        await result(app,cooked);
        const before=snapshot(app);
        if(item.lang!=='en')await language(item.lang);
        equal(snapshot(app),before,'active-language');
        const copy=(await (await fetch('/strings/translated/pages/tools/css-formatter/'+item.lang+'.json')).json()).strings;
        for(const name of ['Clear','Download','Copy']){
            const target=get(name).querySelector('[data-i18n]')||get(name);
            const value=copy[target.dataset.i18n];
            check(value && target.textContent.trim()===value.trim(),'translation');
        }
        app.frame.width=320;
        await layout();await layout();
        targets(app,['ShowSource','ShowResult','Indent','File']);
        await verifyFile(app,savedName,cooked);
        targets(app,['Copy','Download']);
        check(doc.documentElement.scrollWidth<=doc.documentElement.clientWidth+1,'overflow');
        return;
    }
    throw Error('initial');
}
