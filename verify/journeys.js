import { open, startup } from './entry.js';
import { activity } from './locales.js';
import { ok, until, paint, shown, picker } from './controls.js';

const specimens={
    seat:['{"n":11}', '"n": 11\n'],
    points:['{"project":"Scout","build":true,"files":["a","b"]}', 'project: "Scout"\nbuild: true\nfiles:\n  - "a"\n  - "b"\n'],
    numeric:['{"since":"2020-05-02","rank":"34"}', 'since: "2020-05-02"\nrank: "34"\n'],
    location:['{"location":{"x":1}}', 'location:\n  x: 1\n'],
    range:['[0,null,true]', '- 0\n- null\n- true\n'],
    sky:['{"天":"晴"}', '"天": "晴"\n'],
    distance:['[{"km":3},{"km":null}]', '- km: 3\n- km: null\n'],
    date:['"2025-01-01"', '"2025-01-01"\n']
};

async function apply(ui,item){
    const [input,wanted]=specimens[item.sample];
    const {paste,choose,result,source,get,save,write}=ui;
    const typed=item.method==='clip';
    if(typed)paste(input);
    else choose(input,'theme.colors.JSON',item.method==='drag');
    await until(()=>result()===wanted);
    const file=typed?'config.yaml':'theme.colors.yaml';
    ok(source()===input&&get('ResultName').textContent===file,'sync');
    if(item.target==='write')ok(write()===wanted,'copy');
    else await save(file,wanted);
}

const bytes=256*1024;
const record=v=>JSON.stringify({['seat'+v]:v});
const declaration=v=>'seat'+v+': '+v+'\n';
const invalid={
    'no-data':'   ','bad-byte':new Uint8Array([34,0xc3,34]),
    large:'"a'+'λ'.repeat(bytes/2-1)+'"','not-source':record(9),
    trailing:'{"x":2,}',conflict:'{"pin":"north","pin":"south"}',
    alternate:'{"key":false,"k\\u0065y":true}',
    scalar:'"\\udfff"',
    deep:'['.repeat(65)+'false'+']'.repeat(65),many:'['+'1,'.repeat(10000)+'2]'
};
const valid={
    breaks:['{\r"seat1":\r\n1}',declaration(1)], signature:['\ufeff'+record(42),declaration(42)],
    maximum:['"'+'ø'.repeat(bytes/2-1)+'"','"'+'ø'.repeat(bytes/2-1)+'"\n'],
    spaced:['{"ice day":10}','"ice day": 10\n'],
    merge:['{"<<":"name"}','"<<": "name"\n'],
    exact:['{"uid":90071992547409831}', 'uid: 90071992547409831\n'],
    list:['[]','[]\n']
};

async function one(ui,id){
    const {doc,win,get,click,paste,choose,source,result,clear,write,save}=ui;
    const issue=()=>shown(get('FileError'))&&Boolean(get('FileError').textContent.trim());
    const readyAs=text=>until(()=>result()===text&&!get('Download').disabled,'preview');
    if(Object.hasOwn(invalid,id)){
        choose(invalid[id],id==='not-source'?'copy.json.txt':'copy.JSON');
        await until(issue,'recovery');
        ok(source()===''&&result()===''&&get('Download').disabled&&get('Copy').disabled,'sync');
        choose(record(11));
        await readyAs(declaration(11));
        ok(!issue(),'controls');
        return;
    }
    if(Object.hasOwn(valid,id)){
        const [data,wanted]=valid[id];
        if(id==='maximum')ok(new TextEncoder().encode(data).length===bytes,'bounds');
        choose(data);
        await readyAs(wanted);
        ok(source()===data.replace(/^\ufeff/,'').replace(/\r\n?/g,'\n'),'sync');
        return save('shape.yaml',wanted);
    }
    if(id==='demo'){
        click('Example');
        const expected='name: "Notes"\nenabled: true\nports:\n  - 80\n  - 443\nversion: "01"\n';
        await readyAs(expected);
        await inspectColors(ui);
        return save('config.yaml',expected);
    }
    if(id==='blank'){
        choose(record(28));await readyAs(declaration(28));clear();
        ok(get('ResultName').textContent==='config.yaml','reset');return;
    }
    if(id==='stem'){
        choose(record(101),'safe\u202emenu.JSON');await readyAs(declaration(101));
        return save('safe_menu.yaml',declaration(101));
    }
    if(id==='several'||id==='untouched'){
        choose(record(13));await readyAs(declaration(13));
        if(id==='several'){
            const data=new win.DataTransfer();
            for(const stem of ['a','b'])data.items.add(new win.File([record(98)],stem+'.json'));
            ok(!get('SourcePane').dispatchEvent(new win.DragEvent('drop',{dataTransfer:data,bubbles:true,cancelable:true})),'selection');
        }else choose('{"hours":','days.json');
        await until(issue);
        ok(result()===declaration(13)&&source()===record(13)&&get('SourceName').textContent==='shape.json','sync');
        return save('shape.yaml',declaration(13));
    }
    if(id==='amend'){
        choose(record(52));await readyAs(declaration(52));paste('{');
        await until(()=>get('Panel').dataset.state==='Error','recovery');
        ok(get('Download').disabled&&get('Copy').disabled&&result()===''&&get('SourceName').textContent==='shape.json','sync');
        clear();paste(record(80));return readyAs(declaration(80));
    }
    if(id==='delay-file'){
        let resume,returned=false;
        const read=win.File.prototype.arrayBuffer;
        win.File.prototype.arrayBuffer=async function(){
            await new Promise(done=>{resume=done});
            const raw=await read.call(this);returned=true;return raw;
        };
        try{
            choose(record(84));
            await until(()=>resume);
            paste(record(6));
            await readyAs(declaration(6));
            resume();await until(()=>returned);await paint();
            ok(source()===record(6)&&get('SourceName').textContent==='source.json'&&result()===declaration(6),'selection');
        }finally{win.File.prototype.arrayBuffer=read}
        return;
    }
    if(id==='ignore-old'||id==='retry'){
        const Native=win.Worker;
        let held,interrupted=false;
        win.Worker=class extends Native {
            constructor(...args){
                if(id==='retry'){interrupted=true;throw new Error('offline')}
                super(...args);
            }
            postMessage(data,...args){
                if(data!==record(32))return super.postMessage(data,...args);
                const old=this.onmessage;
                held=()=>old({data:{output:'stale'}});
            }
        };
        try{
            paste(record(32));
            if(id==='retry'){
                await until(()=>interrupted&&shown(get('Retry')),'recovery');
                ok(get('Download').disabled && get('Copy').disabled,'controls');
            }else await until(()=>held);
        }finally{ win.Worker=Native }
        if(id==='retry'){
            click('Retry');
            await readyAs(declaration(32));
            ok(!shown(get('Retry')),'recovery');
            return;
        }
        choose(record(74),'latest.json');
        await readyAs(declaration(74));
        held();await paint();
        ok(result()===declaration(74)&&source()===record(74)&&get('SourceName').textContent==='latest.json','sync');
        return save('latest.yaml',result());
    }
    if(id==='blocked'){
        paste(record(21));await readyAs(declaration(21));write(true);
        await until(()=>shown(get('ResultPane').querySelector('[role=alert]')),'recovery');
        return save('config.yaml',declaration(21));
    }
    if(id==='save-and-read'){
        const [raw,expected]=specimens.points;
        choose(raw);await readyAs(expected);
        const blob=await save('shape.yaml',expected);
        clear();
        const reader=new win.File([blob],'shape.yaml',{type:blob.type});
        const data=await reader.text();
        ok(data===expected&&reader.type.startsWith('application/yaml'),'preview');
        const lines=data.trimEnd().split('\n');
        ok(JSON.parse(lines[0].slice(9))==='Scout'&&lines[1]==='build: true'&&lines[2]==='files:','preview');
        ok(lines.slice(3).map(row=>JSON.parse(row.slice(4))).join('/')==='a/b','preview');
        choose(raw);await readyAs(expected);return;
    }
    if(id==='safe'){
        const txt='<button>sample</button>';
        paste(JSON.stringify({row:txt}));await readyAs('row: '+JSON.stringify(txt)+'\n');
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
            ui.clear();ui.paste(record(24));
            await until(()=>ui.result()===declaration(24));
            await ui.save('config.yaml',declaration(24));
        }
        return;
    }
    if(id==='panel'){
        cached=null;
        for(const drag of [false,true]){
            const pane=await open(frame,item);
            await pane.ready();
            const [src,dst]=specimens.sky;
            pane.choose(src,'local.json',drag);
            await until(()=>pane.result()===dst);
            ok(pane.source()===src,'selection');
            await pane.save('local.yaml',dst);
            if(drag){
                pane.choose(record(67),'wrong.bin',true);
                await until(()=>shown(pane.get('FileError')));
                ok(pane.source()===src&&pane.result()===dst,'sync');
                picker(pane.doc,pane.doc.querySelector('footer'),record(96),'away.json',true);
                await paint();
                ok(frame.contentDocument===pane.doc&&pane.source()===src&&pane.result()===dst,'navigation');
                picker(pane.doc,pane.get('Panel'),record(96),'next.json',true);
                await until(()=>pane.result()===declaration(96));
                await pane.save('next.yaml',declaration(96));
            }
        }
        return;
    }
    const special=['keys','phone','another','locale','swap-width','ignore-old','retry'].includes(id);
    const ui=special||!cached?await open(frame,item):cached;
    if(cached===ui)ui.clear();
    else await ui.ready();
    cached=special?null:ui;
    if(special&&id!=='retry'&&id!=='ignore-old')return activity(ui,id);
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
