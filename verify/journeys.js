import {open,startup,cells,equal} from './entry.js';
import {ok,until,shown,pause} from './controls.js';
import {activity} from './locales.js';

const bands='[{"band":"Star","room":8},{"band":"Jet","room":12}]';
const grid=[['band','room'],['Star','8'],['Jet','12']];
const examples={
    first:['{"aisle":"09"}',[['aisle'],['09']]],
    team:[bands,grid],
    absent:['[{"x":false},{"y":null}]',[['x','y'],['false',''],['','null']]],
    nested:['{"city":{"zone":-3},"days":[4,6]}',[['city','days'],['{"zone":-3}','[4,6]']]],
    big:['{"pass":12345678901234567891}',[['pass'],['12345678901234567891']]],
    world:['{"Río":"福","فجر":"🌼"}',[['Río','فجر'],['福','🌼']]],
    quoting:['{"title":"<em>Hi & bye</em>"}',[['title'],['<em>Hi & bye</em>']]],
    stagger:['[{"z":7},{"a":8,"z":0},{"id":"A4"}]',[['z','a','id'],['7','',''],['0','8',''],['','','A4']]],
    spaces:['{"Label  1":"Sky  blue"}',[['Label  1'],['Sky  blue']]],
    later:['[{"k":1},{"k":2},{"k":3,"b":7}]',[['k','b'],['1',''],['2',''],['3','7']]],
    dots:['{"b.c":9,"b":{"c":4}}',[['b.c','b'],['9','{"c":4}']]],
    unit:['{"piece":"\\ud801"}',[['piece'],['"\\ud801"']]],
    'keys-in-order':['{"type":"k","98":6,"3":9}',[['type','98','3'],['k','6','9']]],
    literal:['{"mark":"<script>1</script>"}',[['mark'],['<script>1</script>']]]
};
const padded=n=>'{"a":"violet"}'.padEnd(n);
const bad={
    blank:['   ','Empty'],encoding:[new Uint8Array([123,0xff,125]),'Encoding'],
    large:[padded(262145),'Large'],type:[bands,'Type','bands.txt'],
    syntax:['{"v":10,}','Invalid'],unique:['{"x":1,"x":2}','Duplicate'],
    escape:['{"z":true,"\\u007a":2}','Duplicate'],'empty-key':['{" ":5}','Heading'],
    depth:['{"a":'+'['.repeat(161)+'0'+']'.repeat(161)+'}','Complex'],
    many:['{"arr":['+'1,'.repeat(51000)+'0]}','Complex'],
    rows:[JSON.stringify(Array(2001).fill({a:1})),'Rows'],
    width:[JSON.stringify(Object.fromEntries(Array.from({length:129},(_,i)=>['x'+i,i]))),'Columns'],
    area:[JSON.stringify(Array.from({length:100},(_,i)=>({['k'+i]:9}))),'Cells'],
    'no-columns':['[{},{}]','NoFields'],zero:['[]','NoFields'],array:['[[1]]','Records'],number:['22','Records']
};

function inspect(doc,expected){
    ok(doc.querySelectorAll('table').length===1,'preview');
    ok(!doc.querySelector('em,script,iframe,img,style,a,object'),'preview');
    ok(doc.querySelectorAll('table th[scope="col"]').length===expected[0].length,'labels');
    equal(cells(doc),expected);
}

async function exercise(ui,item){
    const [source,expected]=examples[item.shape||item.id];
    const {paste,choose,wait,get,save,ops,parse}=ui;
    if(item.kind==='paste')paste(source);
    else choose(source,'club.v3.json',item.kind==='drag');
    equal(await wait(),expected);
    if(item.id==='spaces')equal([...get('Preview').querySelectorAll('th,td')].map(n=>n.innerText),expected.flat());
    if(item.send==='copy'){
        const code=ops.write(get('Copy'));
        ok(code&&code.includes('<table')&&!/<html|<!doctype/i.test(code),'copy');
        inspect(parse(code),expected);
    }else inspect(await save(item.kind==='paste'?'table.html':'club.v3_table.html'),expected);
}

export async function run(frame,item){
    const id=item.id,ui=await open(frame,item);
    if(item.slot!=null)return startup(ui,item);
    const {doc,get,click,edit,win,source,save,ready,paste,choose,wait,ops}=ui;
    await ready();
    if(item.shape||examples[id])return exercise(ui,item);
    if(['phone','keyboard','rotation','language','code','view'].includes(id))return activity(ui,id);
    if(bad[id]||id==='several'){
        const [data,why,name]=bad[id]||['','Type'];
        if(id==='several'){
            const files=new win.DataTransfer();
            for(const f of ['a','b'])files.items.add(new win.File([bands],f+'.json'));
            get('File').files=files.files;
            get('File').dispatchEvent(new win.Event('change',{bubbles:true}));
        }else choose(data,name);
        await until(()=>shown(get('FileError')),'reject');
        ok(get('FileError').textContent.includes(get('Message'+why).textContent),'labels');
        ok(!source.value&&get('Download').disabled&&get('Copy').disabled,'selection');
        return;
    }
    if(id==='example'||id==='example-text'){
        click('Example');
        const actual=await wait();
        equal(actual,[['stop','route','time','tags'],['Harbour','{"line":7}','09:15',''],['Museum','{"line":9}','','["old","new"]']]);
        inspect(await save('table.html'),actual);
        if(id==='example-text')ok(doc.querySelector('.tool-faq').textContent.includes(actual[1][1]),'labels');
        return;
    }
    if(id==='panel'){
        for(const drag of [false,true]){
            choose(bands,'entries.json',drag);
            equal(await wait(),grid);
            ok(get('Name').textContent==='entries.json'&&source.value===bands,'selection');
            click('Clear');
        }
        return;
    }
    if(id==='signature'||id==='line-endings'){
        choose((id==='signature'?'\uFEFF':'')+bands.replace('},{','},\r{'));
        equal(await wait(),grid);
        ok(!source.value.includes('\r')&&source.value.startsWith('['),'selection');
        return;
    }
    if(id==='filename'){
        for(const [name,wanted] of [['con','table'],['a\u2066b','a_b_table'],['田'.repeat(83),'田'.repeat(56)+'_table']]){
            choose(bands,name+'.json');
            equal(await wait(),grid);
            inspect(await save(wanted+'.html'),grid);
            click('Clear');
        }
        return;
    }
    if(id==='limit'){
        choose(padded(262144));
        equal(await wait(),[['a'],['violet']]);
        return;
    }
    if(id==='service'||id==='slow-render'){
        const Native=win.Worker;
        let fire;
        win.Worker=class {
            constructor(){if(id==='service')throw Error('disabled')}
            postMessage(){fire=()=>this.onmessage({data:{error:'Invalid'}})}
            terminate(){}
        };
        try {
            paste(bands);
            await until(()=>id==='service'?shown(get('Retry')):Boolean(fire),'events');
            ok(get('Download').disabled,'controls');
        } finally {win.Worker=Native}
        if(id==='service')click('Retry');
        else choose(bands);
        equal(await wait(),grid);
        fire?.();
        await pause(70);
        ok(!shown(get('Error'))&&!get('Download').disabled,'sync');
        return;
    }
    if(['slow-file','supersede','erase'].includes(id)){
        const read=win.File.prototype.arrayBuffer;
        let finish;
        win.File.prototype.arrayBuffer=function(){
            return new Promise(done=>{finish=()=>done(read.call(this))});
        };
        try{
            choose('{"replace":"no"}');
            await until(()=>!!finish);
        }finally{win.File.prototype.arrayBuffer=read}
        if(id==='slow-file')choose(bands,'later.json');
        else if(id==='erase')click('Clear');
        else paste(bands);
        finish();
        await pause(280);
        if(id==='erase')ok(!source.value&&!get('Name').textContent&&get('Copy').disabled,'reset');
        else {
            equal(await wait(),grid);
            ok(source.value===bands,'selection');
        }
        return;
    }
    choose(bands);
    equal(await wait(),grid);
    if(id==='bad-replacement'){
        choose('{','error.json');
        await until(()=>shown(get('FileError')));
        equal(await wait(),grid);
        ok(get('Name').textContent==='bands.json'&&source.value===bands,'selection');
    }else if(id==='again'){
        choose('{"event":"July"}','festival.json');
        equal(await wait(),[['event'],['July']]);
        ok(get('Name').textContent==='festival.json','selection');
    }else if(id==='clear'){
        click('CodeBtn');
        click('Clear');
        ok(!source.value&&!get('Name').textContent&&get('Copy').disabled&&get('Download').disabled&&!get('Preview').querySelector('table'),'reset');
    }else if(id==='invalid-edit'){
        paste('!');
        await until(()=>shown(get('Error')));
        ok(get('Copy').disabled&&get('Download').disabled,'controls');
    }else if(id==='blocked'){
        ops.write(get('Copy'),true);
        await until(()=>shown(doc.querySelector('[data-i18n="JSON_TREE_COPY_ERROR"][role="alert"]')),'copy');
        inspect(ui.parse(ops.write(get('Copy'))),grid);
    }else if(id==='local'){
        ok(['Panel','Input','Editor','Name','Output','File'].every(k=>get(k)?.hasAttribute('data-clarity-mask')||get(k)?.closest('[data-clarity-mask]')||get(k)?.querySelector('[data-clarity-mask]')),'privacy');
        for(const what of [doc.URL,doc.cookie,JSON.stringify(win.dataLayer),JSON.stringify(win.localStorage),JSON.stringify(win.sessionStorage),...win.performance.getEntriesByType('resource').map(x=>x.name)]){
            ok(!/bands\.json|Star/.test(what),'privacy');
        }
    }else if(id==='standalone'||id==='labels'){
        const result=await save('bands_table.html');
        inspect(result,grid);
        ok(!result.querySelector('[src],[href],link')&&result.querySelector('meta[charset]'),'preview');
    }else throw Error('controls');
}
