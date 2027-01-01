import {open,startup} from './entry.js';
import {activity} from './locales.js';
import {ok,until,shown,paint,picker} from './controls.js';
const xml = text => {
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    ok(!doc.querySelector('parsererror') && !doc.doctype, 'preview');
    return doc.documentElement;
};
const first='{"note":"first"}', second='{"note":"more"}', invalidText='{"book":}';
function check(text,later=false) {
    const root=xml(text);
    ok(root.tagName==='note' && root.textContent===(later?'more':'first'), 'preview');
}
function example(text) {
    const top=xml(text);
    const list=top.querySelectorAll('part');
    ok(top.tagName==='inventory'&&list.length===2&&list[0].getAttribute('id')==='007'&&
       list[0].querySelector('name')?.textContent==='Ink & paper'&&list[1].querySelector('quantity')?.textContent==='12','preview');
}
const vector = {
    kit:['{"kit":{"piece":["tab","cap"]}}',r=>r.tagName==='kit' && r.children.length===2 && r.lastElementChild.textContent==='cap'],
    peers:['{"aisle":"B","bin":"08"}',r=>r.tagName==='root'&&r.firstElementChild.tagName==='aisle'&&r.lastElementChild.textContent==='08'],
    label:['{"stock":{"@id":"003","#text":"Ink & pen"}}',r=>r.getAttribute('id')==='003'&&r.textContent==='Ink & pen'],
    flow:['{"title":{"#content":["a ",{"i":"red"}," box"]}}',r=>r.childNodes.length===3&&r.childNodes[1].nodeName==='i'&&r.textContent==='a red box'],
    wide:['{"品":"右 🌱 café"}',r=>r.tagName==='品'&&r.textContent==='右 🌱 café'],
    items:['[true,3,{"part":"ink"}]',r=>r.tagName==='root'&&r.children.length===3&&r.querySelectorAll('item').length===3&&r.querySelector('part')?.textContent==='ink'],
    none:['{"set":{"a":null,"b":"","c":false}}',r=>r.children.length===3&&!r.querySelector('a').textContent&&r.lastElementChild.textContent==='false'],
    digits:['{"batch":92100381018765439351}',r=>r.textContent==='92100381018765439351']
};
function verifyVector(text,sample) {
    ok(vector[sample][1](xml(text)),'preview');
}
const broken = {
    dangling:'{"a":1,}', conflict:'{"a":1,"a":2}', equivalent:'{"z":1,"\\u007a":2}', illegal:'{"12 odd":"ink"}',
    many:'['.repeat(78)+'0'+']'.repeat(78), crowded:JSON.stringify(Array(10051).fill(3)),
    aliases:'{"stock":{"@xmlns:a":"urn:x","@xmlns:b":"urn:x","@a:id":1,"@b:id":2}}',
    unbound:'{"rack":{"q:id":1}}', low:'{"note":"a\\u0001"}', half:'{"note":"\\uD840"}',
    malformed:'{"rack":{"#content":[{"a":2,"b":7}]}}'
};
const specialFiles = {
    prefix:['{"box":{"p:item":{"@p:id":"09"},"@xmlns:p":"urn:part"}}',r=>r.firstElementChild.namespaceURI==='urn:part'&&r.firstElementChild.getAttributeNS('urn:part','id')==='09'],
    breaks:['{"line":{"@key":"a\\tb\\n2\\r3"}}',r=>r.getAttribute('key')==='a\tb\n2\r3'],
    data:['{"value":"x < y & z ]]> \\r"}',r=>r.textContent==='x < y & z ]]> \r'],
    sequence:['{"q":1,"d":2,"a":3}',r=>[...r.children].map(e=>e.tagName).join('')==='qda'],
    readback:['{"dispatch":{"@ref":"A-03","parcel":[true,false]}}',r=>r.tagName==='dispatch'&&r.getAttribute('ref')==='A-03'&&r.querySelectorAll('parcel').length===2],
    noitems:['[]',r=>r.tagName==='root'&&!r.children.length],
    nest:['[[1,2],[3]]',r=>r.children.length===2&&r.firstElementChild.children.length===2&&r.lastElementChild.textContent.trim()==='3'],
    solo:['false',r=>r.tagName==='root'&&r.textContent==='false'],
    literal:['{"sample":"<button>Hi</button>"}',r=>!r.firstElementChild&&r.textContent==='<button>Hi</button>']
};
function verifySingle(text,id) {
    ok(specialFiles[id][1](xml(text)),'preview');
}
const ext='json', out='xml';
const local='brief.'+ext, target='brief.'+out, initial='inventory.xml';
const ready=async ui=>until(()=>ui.result()&&!ui.get('Download').disabled,'preview');
const large=256*1024;
const errors={
    noText:[' \t \n',local], badBytes:[new Uint8Array([198,28]),local], huge:[first.padEnd(large+1),local], wrong:[first,'news.bin']
};
async function row(ui,item) {
    const raw=vector[item.sample][0];
    if (item.method==='clip')ui.paste(raw);
    else ui.choose(raw,local,item.method==='drag');
    await ready(ui);
    ok(ui.source()===raw,'selection');
    const text=ui.result();
    verifyVector(text,item.sample);
    const file=item.target==='save'?await ui.save(item.method==='clip'?initial:target,text):ui.write();
    ok(file===text,'sync');verifyVector(file,item.sample);
}
async function transfer(frame,item) {
    let base;
    for(const drag of [false,true]){
        const ui=await open(frame,item);await ui.ready();
        const {win,doc,get,choose,source,result,save}=ui;
        choose(first,local,drag);await ready(ui);
        ok(source()===first,'selection');
        const text=await save(target,result());check(text);
        if(!drag){base=text;continue}
        ok(base===text,'sync');
        choose('no','wrong.bin',true);
        await until(()=>shown(get('FileError')),'events');
        ok(source()===first&&result()===text,'sync');
        picker(doc,doc.querySelector('footer'),second,local,true);
        await paint();ok(frame.contentDocument===doc&&source()===first&&result()===text,'navigation');
        const seen=[];
        const proto=win.File.prototype,read=proto.arrayBuffer;
        try {
            proto.arrayBuffer=function(...args){seen.push(this.name);return read.apply(this,args)};
            choose(second,'more.'+ext,true);
            await until(()=>source()===second&&result()!==text&&!get('Download').disabled,'selection');
        }finally{proto.arrayBuffer=read}
        check(await save('more.'+out,result()),true);
        ok(seen.length===1&&seen[0]==='more.'+ext&&!shown(get('FileError')),'selection');
    }
}
async function exercise(ui,id) {
    const {doc,win,get,click,choose,source,result,clear,paste,save,write}=ui;
    const issue=()=>shown(get('FileError'))&&get('FileError').textContent.trim();
    const reject=async()=>{
        await until(issue,'recovery');
        ok(source()===''&&result()===''&&get('Copy').disabled&&get('Download').disabled,'sync');
        choose(first);await ready(ui);check(result());ok(!issue(),'recovery');
    };
    if(Object.hasOwn(errors,id)){choose(...errors[id]);return reject()}
    if(Object.hasOwn(broken,id)){choose(broken[id]);return reject()}
    if(Object.hasOwn(specialFiles,id)){
        choose(specialFiles[id][0]);await ready(ui);
        verifySingle(await save(target,result()),id);
        if(id==='literal')ok(!get('ResultPane').querySelector('.cm-content button'),'controls');
        return;
    }
    if(id==='several'){
        const bin=new win.DataTransfer();
        for (const text of [first,second]) bin.items.add(new win.File([text],local));
        get('File').files=bin.files;get('File').dispatchEvent(new win.Event('change',{bubbles:true}));
        return reject();
    }
    if(id==='signature'||id==='carriage'||id==='maximum'||id==='filename'){
        const raw=id==='maximum'?first.padEnd(large):id==='signature'?'\uFEFF'+first:id==='carriage'?'\r'+first+'\r':first;
        choose(raw,id==='filename'?'..book?07.'+ext:local);
        await ready(ui);
        ok(source()===raw.replace(/^\uFEFF/,'').replace(/\r/g,'\n'),'selection');
        return check(await save(id==='filename'?'book_07.'+out:target,result()));
    }
    if(id==='demo'){
        click('Example');await ready(ui);example(result());
        await inspectColors(ui);
        return example(await save(initial,result()));
    }
    if(id==='earlier'){
        let release;
        const gate=new Promise(done=>release=done),read=win.File.prototype.arrayBuffer;
        let seen=false;
        try{
            win.File.prototype.arrayBuffer=async function(...args){
                if(this.name===local){seen=true;await gate}
                return read.apply(this,args);
            };
            choose(first);await until(()=>seen,'events');
            choose(second,'more.'+ext);await ready(ui);check(result(),true);
        } finally {release();win.File.prototype.arrayBuffer=read}
        await paint();ok(source()===second&&get('SourceName').textContent==='more.'+ext,'selection');
        return check(await save('more.'+out,result()),true);
    }
    if(id==='denied'){
        choose(first);await ready(ui);const old=result();
        ok(write(true)===undefined,'recovery');
        await paint();ok(result()===old&&write()===old,'sync');return;
    }
    if(id==='again'){
        paste(first);await ready(ui);
        const original=await save(initial,result());
        check(original);clear();ok(!result(),'reset');choose(first);
        await ready(ui);ok(result()===original,'sync');return;
    }
    if(id==='invalidEdit'){
        paste(first);await ready(ui);
        get('SourceEditor').querySelector('.cm-content').focus();
        paste(invalidText);await until(()=>get('Panel').dataset.state==='Error','recovery');
        ok(!result()&&get('Download').disabled&&get('Copy').disabled,'selection');
        clear();paste(second);await ready(ui);return check(result(),true);
    }
    if(id==='badReplace'||id==='reset'||id==='masked'){
        choose(first);await ready(ui);const saved=result();check(saved);
        if(id==='masked'){
            for(const field of ['Source','SourceEditor','Result','ResultEditor','SourceName','ResultName'])
                ok(get(field).closest('[data-clarity-mask=true]'),'controls');
            return;
        }
        if(id==='reset'){clear();ok(!source()&&!result()&&get('Download').disabled&&get('ResultName').textContent===initial,'reset');return}
        choose(invalidText,'other.'+ext);await until(issue,'recovery');
        ok(get('SourceName').textContent===local&&source()===first&&result()===saved,'sync');
        return check(await save(target,saved));
    }
    throw Error('controls');
}
async function xmlExtra(ui,id){
    const {doc,win,get,paste,save,click,result,source}=ui;
    if(id==='recipe'){
        const guide=doc.querySelector('[data-i18n$="_GUIDE_ROOT_BODY"]');
        ok(guide.textContent.includes('<root>')&&guide.textContent.includes('<item>')&&!guide.children.length,'labels');
        paste('[1,2]');await ready(ui);
        const root=xml(await save(initial,result()));
        return ok(root.tagName==='root'&&root.children.length===2&&root.lastElementChild.tagName==='item','preview');
    }
    const Base=win.Worker;
    let finish;
    try{
        if(id==='retry'){
            win.Worker=function(){throw new Error('unavailable')};
            paste(first);
            await until(()=>shown(get('Retry')),'recovery');
            ok(!result()&&get('Download').disabled,'sync');
        } else {
            win.Worker=class extends Base{
                postMessage(){
                    const current=this.onmessage;
                    finish=()=>current({data:{output:'<stale/>'}});
                }
            };
            paste(first);
            await until(()=>finish,'events');
        }
    }finally{win.Worker=Base}
    if(id==='retry')click('Retry');
    else{ui.clear();paste(second)}
    await ready(ui);
    if(finish){finish();await paint();ok(source()===second,'sync')}
    check(await save(initial,result()),id!=='retry');
}
let session;
export async function run(frame,item){
    const {id}=item;
    if(item.slot!==undefined){
        session=null;
        return startup(await open(frame,item),item,first,second,check);
    }
    if(id==='panel'){
        session=null;
        return transfer(frame,item);
    }
    const fresh=['keys','phone','another','locale','swap-width'].includes(id);
    const ui=fresh||!session?await open(frame,item):session;
    if(session===ui)ui.clear();
    else await ui.ready();
    session=fresh?null:ui;
    if(fresh)return activity(ui,id,first,second,check,example);
    if(item.method)return row(ui,item);
    if(['delayed','retry','recipe'].includes(id)) return xmlExtra(ui,id);
    return exercise(ui,id);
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
