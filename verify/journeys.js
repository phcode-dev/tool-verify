import { open, startup } from './entry.js';
import { activity } from './locales.js';
import { ok, until, paint, shown, picker } from './controls.js';

// Check the generated rules independently of formatting and object member order.
function read(text) {
    const doc=JSON.parse(text);
    ok(doc.$schema==='http://json-schema.org/draft-06/schema#','preview');
    const follow=v=>{
        if (!v.$ref) return v;
        ok(/^#\/definitions\/[^/]+$/.test(v.$ref),'preview');
        const key=v.$ref.slice(14);
        ok(Object.hasOwn(doc.definitions,key),'preview');
        return doc.definitions[key];
    };
    return { root:follow(doc), follow };
}
function field(root,key,type) {
    ok(root.type==='object'&&root.additionalProperties===false,'preview');
    ok(Object.hasOwn(root.properties,key)&&root.properties[key].type===type,'preview');
    ok(root.required.includes(key),'preview');
    return root.properties[key];
}
const examples={
    profile:['{"site":"Landing"}',r=>field(r,'site','string')],
    project:['{"user":"Fenn","archived":false,"filters":[1,2],"label":null}',r=>{
        field(r,'user','string');
        field(r,'archived','boolean');
        field(r,'label','null');
        ok(field(r,'filters','array').items.type==='integer','preview');
    }],
    'looks-numeric':['{"code":"000045"}',r=>field(r,'code','string')],
    path:['{"barn":{"count":14}}',(r,f)=>field(f(r.properties.barn),'count','integer')],
    mixed:['{"free":false,"seats":12}',r=>{
        field(r,'free','boolean');field(r,'seats','integer');
    }],
    unicode:['{"âge":"七"}',r=>field(r,'âge','string')],
    nothing:['{"last":null}',r=>field(r,'last','null')],
    fraction:['0.375',r=>ok(r.type==='number','preview')]
};
async function apply(ui,item){
    const [input,check]=examples[item.sample];
    const {paste,choose,result,source,get,save,write}=ui;
    const typed=item.method==='clip';
    const name=typed?'config.schema.json':'route.list.schema.json';
    if(typed)paste(input);
    else choose(input,'route.list.JsOn',item.method==='drag');
    await until(()=>result()&&!get('Download').disabled,'preview');
    const text=result();
    const {root,follow}=read(text);
    check(root,follow);
    ok(source()===input&&get('ResultName').textContent===name,'sync');
    if(item.target==='write')ok(write()===text,'copy');
    else {
        const saved=read(await save(name,text));
        check(saved.root,saved.follow);
    }
}
const limit=256*1024;
const invalid={
    'no-data':[''],'bad-byte':[new Uint8Array([255,198])],
    large:['"'+'é'.repeat(limit/2)+'"'],
    'other-kind':['{}','metadata.json.txt'],
    dangling:['{"a":[1,]}'],twice:['{"a":false,"a":1}'],
    alias:['{"d":4,"\\u0064":2}'],deep:['['.repeat(74)+'3'+']'.repeat(74)],
    'long-array':['['+'1,'.repeat(10001)+'1]'],
    'half-character':['{"name":"\\udffe"}']
};
const valid={
    signature:['\ufeff{"x":"06"}',r=>field(r,'x','string')],
    cr:['{\r"m": -2\r}',r=>field(r,'m','integer')],
    maximum:['"'+'é'.repeat(limit/2-1)+'"',r=>ok(r.type==='string','preview')],
    'odd-spaces':['{"two / names":true}',r=>field(r,'two / names','boolean')],
    'link-value':['"https://example.invalid/private"',r=>ok(r.type==='string'&&!r.format&&!Object.keys(r).some(k=>k.startsWith('qt-')),'preview')],
    'literal-ref':['{"$ref":"https://example.invalid/a"}',r=>field(r,'$ref','string')],
    'large-digits':['{"points":9223372036854775817,"delta":-4.5e-731}',r=>{
        field(r,'points','integer');field(r,'delta','number');
    }],
    'object-names':['{"__proto__":1,"constructor":true}',r=>{
        field(r,'__proto__','integer');field(r,'constructor','boolean');
    }],
    records:['[{"id":1,"color":"teal"},{"id":2}]',(r,follow)=>{
        ok(r.type==='array','preview');
        const item=follow(r.items);
        field(item,'id','integer');
        ok(!item.required.includes('color')&&Object.hasOwn(item.properties,'color'),'preview');
    }],
    'no-elements':['[]',r=>ok(r.type==='array'&&!r.minItems,'preview')]
};

async function one(ui,id){
    const {doc,win,get,click,choose,source,result,clear,paste,write,save}=ui;
    const issue=()=>shown(get('FileError'))&&get('FileError').textContent.trim();
    async function current(kind){
        await until(()=>result()&&!get('Download').disabled,'preview');
        const parsed=read(result());
        if(kind)ok(parsed.root.type===kind,'preview');
        return parsed;
    }
    if(Object.hasOwn(invalid,id)){
        choose(...invalid[id]);
        await until(issue,'recovery');
        ok(source()===''&&result()===''&&get('Copy').disabled&&get('Download').disabled,'sync');
        choose('true');await current('boolean');ok(!issue(),'recovery');return;
    }
    if(Object.hasOwn(valid,id)){
        const [input,check]=valid[id];
        choose(input);
        const {root,follow}=await current();
        check(root,follow);
        const parsed=read(await save('shape.schema.json',result()));
        check(parsed.root,parsed.follow);
        if(id==='cr')ok(!source().includes('\r'),'selection');
        return;
    }
    if(id==='guide-recipe'){
        const section=doc.querySelector('details.tool-guide-item');
        if(!section.open) section.querySelector('summary').click();
        await until(()=>shown(section.querySelector('code')),'layout');
        const parts=section.querySelector('code').textContent.split('→');
        ok(parts.length===2,'initial');
        const original=parts[0].trim(), values=JSON.parse(original);
        ok(values.enabled===true && values.version==='01','preview');
        const fragment=JSON.parse('{'+parts[1]+'}').properties;
        ok(fragment.enabled.type==='boolean'&&fragment.version.type==='string','preview');
        paste(original);
        await current('object');
        const file=read(await save('config.schema.json',result()));
        for(const k of ['enabled','version'])field(file.root,k,fragment[k].type);
        ok(file.root.required.length===2&&Object.keys(file.root.properties).length===2,'preview');
        return;
    }
    if(id==='demo'){
        click('Example');
        const {root}=await current('object');
        field(root,'name','string');field(root,'enabled','boolean');
        ok(field(root,'ports','array').items.type==='integer','preview');
        field(root,'version','string');field(root,'cover','null');
        await inspectColors(ui);
        return save('config.schema.json',result());
    }
    if(id==='blank'){
        choose('28');await current('integer');clear();
        ok(get('ResultName').textContent==='config.schema.json','reset');return;
    }
    if(id==='stem'){
        choose('true','safe\u202emenu.JSON');await current('boolean');
        return save('safe_menu.schema.json',result());
    }
    if(id==='several'||id==='untouched'){
        choose('13');await current('integer');
        const kept=result();
        if(id==='several'){
            const data=new win.DataTransfer();
            for(const stem of ['a','b'])data.items.add(new win.File(['false'],stem+'.json'));
            ok(!get('SourcePane').dispatchEvent(new win.DragEvent('drop',{dataTransfer:data,bubbles:true,cancelable:true})),'selection');
        }else choose('[1,]','invalid.json');
        await until(issue,'recovery');
        ok(result()===kept&&source()==='13'&&get('SourceName').textContent==='shape.json','sync');
        return save('shape.schema.json',kept);
    }
    if(id==='amend'){
        choose('52');await current('integer');paste('[.');
        await until(()=>get('Panel').dataset.state==='Error','recovery');
        ok(get('Download').disabled&&get('Copy').disabled&&result()===''&&get('SourceName').textContent==='shape.json','sync');
        clear();paste('false');await current('boolean');return;
    }
    if(id==='delay-file'){
        let resume,returned=false;
        const readFile=win.File.prototype.arrayBuffer;
        win.File.prototype.arrayBuffer=async function(){
            await new Promise(done=>{resume=done});
            const raw=await readFile.call(this);returned=true;return raw;
        };
        try{
            choose('84');
            await until(()=>resume);
            paste('null');resume();await until(()=>returned);await current('null');
            ok(source()==='null'&&get('SourceName').textContent==='source.json','selection');
        }finally{win.File.prototype.arrayBuffer=readFile}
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
                reply=()=>cb({data:{output:'{}'}});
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
            await current('integer');
            ok(!shown(get('Retry')),'recovery');
        }else{
            paste('false');await current('boolean');
            const saved=result();
            reply();await paint();
            ok(source()==='false'&&result()===saved&&get('SourceName').textContent==='source.json'&&get('ResultName').textContent==='config.schema.json','sync');
        }
        return;
    }
    if(id==='blocked'){
        paste('21');await current('integer');write(true);
        await until(()=>shown(get('ResultPane').querySelector('[role=alert]')),'recovery');
        return save('config.schema.json',result());
    }
    if(id==='output-check'||id==='save-and-read'){
        const raw='{"iso":"007","open":false}';
        choose(raw);await current('object');
        const body=await save('shape.schema.json',result());
        const {root}=read(body);
        field(root,'iso','string');
        field(root,'open','boolean');
        ok(root.required.length===2&&Object.keys(root.properties).length===2,'preview');
        if(id==='output-check'){
            ok(!body.includes('007')&&write()===body,'copy');
        }else{
            clear();
            choose(body,'rules.schema.json');
            const next=await current('object');
            ok(source()===body&&result()!==body&&Object.hasOwn(next.root.properties,'$schema'),'preview');
            await save('rules.schema.schema.json',result());
        }
        return;
    }
    if(id==='safe'){
        paste('{"note":"<button>sample</button>"}');
        const {root}=await current('object');
        field(root,'note','string');
        ok(doc.querySelectorAll('.hc-editor[data-clarity-mask=true]').length===2,'controls');
        ok(!doc.querySelector('.hc-editor button')&&!result().includes('sample'),'preview');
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
            ui.clear();ui.paste('false');
            await until(()=>ui.result()&&!ui.get('Copy').disabled);
            const file=read(await ui.save('config.schema.json',ui.result()));
            ok(file.root.type==='boolean','preview');
        }
        return;
    }
    if(id==='panel'){
        cached=null;
        let saved;
        for(const drag of [false,true]){
            const ui=await open(frame,item);await ui.ready();
            const [raw,check]=examples.profile;
            ui.choose(raw,'local.json',drag);
            await until(()=>ui.result()&&!ui.get('Download').disabled);
            check(read(ui.result()).root);
            ok(ui.source()===raw,'selection');
            const file=await ui.save('local.schema.json',ui.result());
            if(!drag){saved=file;continue}
            ok(saved===file,'sync');
            ui.choose('true','wrong.bin',true);
            await until(()=>shown(ui.get('FileError')));
            ok(ui.source()===raw&&ui.result()===saved,'sync');
            picker(ui.doc,ui.doc.querySelector('footer'),'96','away.json',true);
            await paint();
            ok(frame.contentDocument===ui.doc&&ui.source()===raw&&ui.result()===saved,'navigation');
            const changes=[];
            const proto=ui.win.File.prototype;
            const prior=Object.getOwnPropertyDescriptor(proto,'arrayBuffer');
            const original=proto.arrayBuffer;
            try {
                proto.arrayBuffer=function(...args){
                    changes.push(this.name);
                    return original.apply(this,args);
                };
                ui.choose('96','next.json',true);
                await until(()=>ui.source()==='96'&&ui.result()&&!ui.get('Download').disabled);
            } finally {
                if(prior)Object.defineProperty(proto,'arrayBuffer',prior);
                else delete proto.arrayBuffer;
            }
            ok(read(await ui.save('next.schema.json',ui.result())).root.type==='integer','preview');
            await paint();
            ok(changes.length===1&&changes[0]==='next.json'&&!shown(ui.get('FileError')),'selection');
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
