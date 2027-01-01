import {open,startup} from './entry.js';
import {activity} from './locales.js';
import {ok,until,shown,paint,picker} from './controls.js';
const first='<note>first</note>', second='<note>more</note>', invalidText='<e></x>';
function check(text,later=false) {
    ok(JSON.parse(text).note===(later?'more':'first'),'preview');
}
function example(text) {
    const {item}=JSON.parse(text);
    ok(item['@id']==='007'&&item.name==='Ink'&&item.color.join(',')==='red,blue','preview');
}
const vector = {
    zeros:['<kit code="02">003</kit>',{kit:{'@code':'02','#text':'003'}}],
    prefix:['<d:tag xmlns:d="urn:test">yes</d:tag>',{'d:tag':{'@xmlns:d':'urn:test','#text':'yes'}}],
    word:['<item>false</item>',{item:'false'}],
    prose:['<p>Read <i>this</i>.</p>',{p:{'#content':['Read ',{i:'this'},'.']}}],
    wide:['<品>右 🌱 café</品>',{'品':'右 🌱 café'}],
    alternating:['<x><a>1</a><b/><a>2</a></x>',{x:{'#content':[{a:'1'},{b:''},{a:'2'}]}}],
    space:['<q><a>A</a> <b>B</b></q>',{q:{'#content':[{a:'A'},' ',{b:'B'}]}}],
    adjacent:['<box><unit>3</unit><unit>8</unit></box>',{box:{unit:['3','8']}}]
};
function verifyVector(text,sample) {
    ok(JSON.stringify(JSON.parse(text))===JSON.stringify(vector[sample][1]),'preview');
}
const broken = {
    comments:'<!-- just one comment -->', entity:'<a>&missing;</a>', attribute:'<q v=3/>', open:'<order><sku/>',
    many:'<e>'.repeat(105)+'</e>'.repeat(105), declare:'<!DOCTYPE book><book/>', pair:'<a/><b/>',
    wideResult:'<e>'.repeat(76)+'<v n="2"/>'.repeat(15000)+'</e>'.repeat(76)
};
const specialFiles = {};
const verifySingle=()=>ok(false,'controls');
const ext='xml', out='json';
const local='brief.'+ext, target='brief.'+out, initial='converted.json';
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
