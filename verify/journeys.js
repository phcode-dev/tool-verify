import { open, startup } from './entry.js';
import { activity } from './locales.js';
import { ok, until, paint, shown, picker } from './controls.js';

const specimens={
    digits:['token: 18446744073709551615','{\n  "token": 18446744073709551615\n}'],
    postal:['room: "042"',JSON.stringify({room:'042'},null,2)],
    sequence:['jobs:\n  - title: clean\n  - title: deploy',JSON.stringify({jobs:[{title:'clean'},{title:'deploy'}]},null,2)],
    prose:['story: |-\n  A\n  B',JSON.stringify({story:'A\nB'},null,2)],
    reuse:['row: &id blue\ncolor: *id',JSON.stringify({row:'blue',color:'blue'},null,2)],
    section:['---\n120\n---\nnull',JSON.stringify([120,null],null,2)],
    script:['zone: 成都 🌏',JSON.stringify({zone:'成都 🌏'},null,2)]
};
async function apply(ui,item){
    const [input,wanted]=specimens[item.sample];
    const {paste,choose,result,source,get,save,write}=ui;
    const typed=item.method==='clip';
    if(typed)paste(input);
    else choose(input,'tasks.list.'+item.method);
    await until(()=>result()===wanted);
    const file=typed?'converted.json':'tasks.list.json';
    ok(source()===input&&get('ResultName').textContent===file,'sync');
    if(item.target==='write')ok(write()===wanted,'copy');
    else await save(file,wanted);
}

const bytes=256*1024;
const invalid={
    'no-data':'','just-note':'# alone','bad-byte':new Uint8Array([255,198]),
    large:'m'.repeat(bytes+1),'not-settings':'x',
    'numeric-key':'5: alpha','mixed-key':'true: blue\n"true": green',
    'repeat-key':'loc: 1\nloc: 2',inherit:'foo: &t {q: r}\nbar: {<<: *t}',
    typed:'v: !custom name',infinity:'v: -.inf',earlier:'%YAML 1.1\n---\nx: on',
    missing:'p: *lost',endless:'link: &self [*self]',
    'large-alias':'d: &base 5\nmenu: ['+Array(102).fill('*base').join(',')+']',
    deep:'['.repeat(68)+'false'+']'.repeat(68),
    'last-error':'---\n4\n---\n[broken'
};
const valid={
    flag:['false','false'],sign:['-0','-0'],nothing:['null','null'],
    breaks:['w: 5\rh: 8','{\n  "w": 5,\n  "h": 8\n}'],
    signature:['\ufeff42','42'],maximum:['12 #'.padEnd(bytes,'x'),'12']
};
async function one(ui,id){
    const {doc,win,get,click,view,paste,choose,source,result,ready,clear,write,save}=ui;
    const issue=()=>shown(get('FileError'))&&Boolean(get('FileError').textContent.trim());
    const readyAs=text=>until(()=>result()===text&&!get('Download').disabled,'preview');
    if(Object.hasOwn(invalid,id)){
        choose(invalid[id],id==='not-settings'?'copy.yml.txt':'copy.YAML');
        await until(issue,'recovery');
        ok(source()===''&&result()===''&&get('Download').disabled&&get('Copy').disabled,'sync');
        choose('11');
        await readyAs('11');
        ok(!issue(),'controls');
        return;
    }
    if(Object.hasOwn(valid,id)){
        const [data,wanted]=valid[id];choose(data);await readyAs(wanted);
        return save('shape.json',wanted);
    }
    if(id==='demo'){
        click('Example');
        await until(()=>result()!=='');
        ok(JSON.parse(result()).name==='North'&&result().includes('9007199254740993'),'preview');
        await inspectColors(ui);
        return save('converted.json',result());
    }
    if(id==='blank'){
        choose('28');await readyAs('28');clear();
        ok(get('ResultName').textContent==='converted.json','reset');return;
    }
    if(id==='stem'){
        choose('101','safe\u202emenu.YML');await readyAs('101');
        return save('safe_menu.json','101');
    }
    if(id==='several'||id==='untouched'){
        choose('13');await readyAs('13');
        if(id==='several'){
            const data=new win.DataTransfer();
            for(const stem of ['a','b'])data.items.add(new win.File(['98'],stem+'.yaml'));
            ok(!get('SourcePane').dispatchEvent(new win.DragEvent('drop',{dataTransfer:data,bubbles:true,cancelable:true})),'selection');
        }else choose('a: [','invalid.yml');
        await until(issue);
        ok(result()==='13'&&source()==='13'&&get('SourceName').textContent==='shape.yaml','sync');
        return save('shape.json','13');
    }
    if(id==='amend'){
        choose('52');await readyAs('52');paste('[.');
        await until(()=>get('Panel').dataset.state==='Error','recovery');
        ok(get('Download').disabled&&get('Copy').disabled&&result()===''&&get('SourceName').textContent==='shape.yaml','sync');
        clear();paste('80');return readyAs('80');
    }
    if(id==='delay-file'){
        let resume,returned=false;
        const read=win.File.prototype.arrayBuffer;
        win.File.prototype.arrayBuffer=async function(){
            await new Promise(done=>{resume=done});
            const raw=await read.call(this);returned=true;return raw;
        };
        try{
            choose('84');
            await until(()=>resume);
            paste('6');
            resume();await until(()=>returned);await readyAs('6');
            ok(source()==='6'&&get('SourceName').textContent==='source.yaml','selection');
        }finally{win.File.prototype.arrayBuffer=read}
        return;
    }
    if(id==='delay-processing'||id==='retry'){
        const Worker=win.Worker;
        let reply;
        win.Worker=class extends Worker{
            constructor(...args){
                if(id==='retry')throw Error('disabled');
                super(...args);
            }
            postMessage(){
                const cb=this.onmessage;
                reply=()=>cb({data:{output:'18'}});
            }
        };
        try{
            if(id==='retry'){
                paste('56');
                await until(()=>shown(get('Retry')),'recovery');
                ok(!result()&&get('Copy').disabled,'sync');
            }else{
                choose('18');
                await until(()=>reply);
            }
        }finally{win.Worker=Worker}
        if(id==='retry'){
            click('Retry');
            await readyAs('56');
            ok(!shown(get('Retry')),'recovery');
        }else{
            paste('44');await readyAs('44');
            reply();await paint();
            ok(source()==='44'&&result()==='44','sync');
        }
        return;
    }
    if(id==='blocked'){
        paste('21');await readyAs('21');write(true);
        await until(()=>shown(get('ResultPane').querySelector('[role=alert]')),'recovery');
        return save('converted.json','21');
    }
    if(id==='save-and-read'){
        choose('id: 123456789123456789');
        const val='{\n  "id": 123456789123456789\n}';
        await readyAs(val);
        await save('shape.json',val);
        clear();paste(val);await readyAs(val);
        return;
    }
    if(id==='safe'){
        const txt='<button>probe</button>';
        paste(txt);await readyAs(JSON.stringify(txt));
        ok(doc.querySelectorAll('.hc-editor[data-clarity-mask=true]').length===2,'controls');
        ok(!doc.querySelector('.hc-editor button'),'preview');
        return;
    }
    throw Error('controls');
}

let cached;
export async function run(frame,item){
    const {id}=item;
    if(item.slot!==undefined){
        cached=null;
        const ui=await open(frame,item);
        await startup(ui,item);
        if(id==='pure-text'){
            ok(shown(ui.get('Source'))&&!ui.get('SourceEditor').querySelector('.cm-content'),'initial');
            ui.clear();
            ui.paste('age: 2');
            await until(()=>ui.result()==='{\n  "age": 2\n}');
            await ui.save('converted.json',ui.result());
        }
        return;
    }
    if(id==='panel'){
        cached=null;
        for(const drag of [false,true]){
            const pane=await open(frame,item);
            await pane.ready();
            const [src,dst]=specimens.digits;
            pane.choose(src,'local.yml',drag);
            await until(()=>pane.result()===dst);
            ok(pane.source()===src,'selection');
            await pane.save('local.json',dst);
            if(drag){
                pane.choose('untouched','wrong.bin',true);
                await until(()=>shown(pane.get('FileError')));
                ok(pane.source()===src&&pane.result()===dst,'sync');
                picker(pane.doc,pane.doc.querySelector('footer'),'96','away.yml',true);
                await paint();
                ok(frame.contentDocument===pane.doc&&pane.source()===src&&pane.result()===dst,'navigation');
                picker(pane.doc,pane.get('Panel'),'96','next.yml',true);
                await until(()=>pane.result()==='96');
                await pane.save('next.json','96');
            }
        }
        return;
    }
    const special=['keys','phone','another','locale','swap-width'].includes(id);
    const ui=special||!cached?await open(frame,item):cached;
    if(cached===ui)ui.clear();
    else await ui.ready();
    cached=special?null:ui;
    if(special)return activity(ui,id);
    if(item.method)return apply(ui,item);
    return one(ui,id);
}

async function inspectColors({frame,win,get,view,source,result}) {
    const width=frame.width, before=[source(),result()];
    for(const size of [1180,360]){
        frame.width=size;
        await paint();
        for(const side of ['Source','Result']){
            view(side);
            await until(()=>{
                const pane=get(side+'Pane');
                const styled=[...pane.querySelectorAll('.cm-content .cm-line span')]
                    .filter(t=>shown(t)&&t.textContent.trim().length>0);
                return new Set(styled.map(t=>win.getComputedStyle(t).color)).size>=2;
            },'preview');
        }
        ok(source()===before[0]&&result()===before[1],'preview');
    }
    view('Source');
    frame.width=width;
    await paint();
}
