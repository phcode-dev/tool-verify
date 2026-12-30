import {open,startup} from './entry.js';
import {ok,until,pause,paint,shown} from './controls.js';
import {activity} from './locales.js';

const content={
    dialog:'He said, "Go!"',
    returns:'Part I\nPart II\tNotes',
    greek:'Σύνολο 🎐 かぜ e\u0301',
    slash:'file:\\north\\notes\\t',
    layer:JSON.stringify({p:'"123"'}),
    indent:' \t  Item   '
};
let prior;

async function apply(ui, item) {
    const {method,sample,operation,target}=item;
    const {get,choose,click,source,result,paste,write,save}=ui;
    const quote=operation==='quote';
    click(quote?'Encode':'Decode');
    const plain=content[sample];
    const quoted=JSON.stringify(plain);
    const from=quote?plain:quoted, to=quote?quoted:plain;
    if(method==='clip') paste(from);
    else choose(from,'pocket.v2.'+method);
    await until(()=>result()===to);
    ok(source()===from && !get('Copy').disabled && !get('Download').disabled,'sync');
    const name=(method==='clip'?'':'pocket.v2_') + (quote?'escaped.json':'unescaped.txt');
    ok(get('ResultName').textContent===name,'labels');
    if(target==='write') ok(write()===to,'copy');
    else await save(name,to);
}

async function delayed(ui) {
    const {win,choose,result,paste,source}=ui;
    let release;
    const old=win.File.prototype.arrayBuffer;
    const lock=new Promise(resolve=>release=resolve);
    let started=false,done=false;
    win.File.prototype.arrayBuffer=async function(){
        const data=await old.call(this);
        started=true;
        await lock;
        done=true;
        return data;
    };
    try{
        choose('"File"');
        await until(()=>started);
        paste('"My draft"');
        release();
        await until(()=>done);
        await paint();
        ok(source()==='"My draft"' && result()==='My draft','sync');
        await ui.save('unescaped.txt','My draft');
    }finally{
        release();
        win.File.prototype.arrayBuffer=old;
    }
}

async function other(ui,id){
    const {doc,get,paste,click,result,source,choose,save,write,clear}=ui;
    const example=()=>{click('Example');ok(source() && result()===JSON.parse(source()),'preview');};
    const max=262144;
    const verifyProblem=async expected=>{
        await until(()=>get('Panel').dataset.state===expected,'recovery');
        ok(!result() && get('Copy').disabled && get('Download').disabled && get('Status').textContent,'recovery');
    };
    const bad={
        'broken-slash':['"bad\\x41"','Syntax'],
        'partial':['"unfinished','Syntax'],
        'array':['["one"]','String'],
        'orphan':['"\\uDC00"','Unicode'],
        'above':['"'+ 'k'.repeat(max-1) +'"','Large']
    }[id];
    if(bad){
        paste(bad[0]);
        await verifyProblem(bad[1]);
        clear();
        example();
        return;
    }
    const inputs={
        'nothing':['""',''],
        'zero-byte':['"x\\u0000y"','x\0y'],
        'flag':['"\\uD83C\\uDDE8\\uD83C\\uDDE6"','🇨🇦'],
        'padding':['  "  on  "  ','  on  '],
        'inside':['"\\"two\\""','"two"'],
        'angle':['"<b>Six</b>"','<b>Six</b>'],
        'folder':['"D:\\\\app\\\\data"','D:\\app\\data']
    }[id];
    if(inputs){
        paste(inputs[0]);
        ok(result()===inputs[1],'preview');
        ok(get('Copy').disabled===(id==='nothing'||id==='zero-byte'),'copy');
        if(id==='angle')ok(!get('Panel').querySelector('.cm-content b'),'layer');
        return save('unescaped.txt',inputs[1]);
    }
    if(id==='exact'){
        const payload='ü'.repeat((max-2)/2);
        choose('"'+payload+'"','limit.json');
        await until(()=>!get('Download').disabled);
        return save('limit_unescaped.txt',payload);
    }
    if(id==='large-output'){
        click('Encode');
        const payload='\\'.repeat(max/2+2);
        choose(payload,'rows.txt');
        await until(()=>!get('Download').disabled);
        return save('rows_escaped.json',JSON.stringify(payload));
    }
    if(id==='demo'){example();return ok(write()===result(),'copy');}
    if(id==='erase'){example();clear();return;}
    if(id==='slow-open')return delayed(ui);
    if(id==='stale'){
        choose('"Over"');
        await until(()=>result()==='Over');
        paste('!');
        ok(source()==='!"Over"','selection');
        return verifyProblem('String');
    }
    if(id==='switch'){
        choose('"Over"');
        await until(()=>result()==='Over');
        click('Encode');
        ok(source()==='"Over"'&&result()===JSON.stringify('"Over"'),'sync');
        await save('shape_escaped.json',result());
        click('Decode');
        return save('shape_unescaped.txt','Over');
    }
    if(id==='filename'){
        choose('"Line"','...Print?Me.JSON');
        await until(()=>result()==='Line');
        return save('Print_Me_unescaped.txt','Line');
    }
    if(id==='mark'){
        choose('\uFEFF"\\uFEFFgo"','film.txt');
        await until(()=>result()==='\uFEFFgo');
        await save('film_unescaped.txt','\uFEFFgo');
        clear();
        click('Encode');
        choose('One\r\nTwo\rThree','verses.txt');
        await until(()=>!get('Download').disabled);
        return save('verses_escaped.json','"One\\r\\nTwo\\rThree"');
    }
    if(id==='suffix'||id==='broken-bytes'||id==='keep'){
        choose('"First"','one.json');
        await until(()=>result()==='First');
        choose(id==='broken-bytes'?new Uint8Array([0xc0,0xaf]):'wrong',id==='suffix'?'a.csv':'a.json');
        await until(()=>shown(get('FileError')),'recovery');
        ok(result()==='First' && source()==='"First"' && get('FileError').textContent,'recovery');
        return save('one_unescaped.txt','First');
    }
    if(id==='blocked'||id==='retry'){
        paste('"Tuesday"');
        write(true);
        const alert=()=>get('Panel').querySelector('.tool-error[role=alert]:not([hidden])');
        await until(alert,'copy');
        ok(alert().textContent && result()==='Tuesday','copy');
        if(id==='retry'){
            ok(write()==='Tuesday','copy');
            await until(()=>!alert(),'copy');
        } else await save('unescaped.txt','Tuesday');
        return;
    }
    if(id==='private'){
        const marker='private-sample-04617';
        const start=ui.win.performance.now();
        choose('"'+marker+'"',marker+'.txt');
        await until(()=>result()===marker);
        for(const key of ['Source','Result','File','SourceName','ResultName'])
            ok(get(key).closest('[data-clarity-mask="true"]'),'layer');
        for(const field of doc.querySelectorAll('#hdPanel .cm-content'))
            ok(field.closest('[data-clarity-mask="true"]'),'layer');
        ok(!doc.location.href.includes(marker),'layer');
        await pause(50);
        ok(!ui.win.performance.getEntriesByType('resource').some(x=>x.startTime>=start&&x.name.includes(marker)),'layer');
        ok(!Object.keys(ui.win.localStorage).some(k=>String(ui.win.localStorage.getItem(k)).includes(marker)),'layer');
        return;
    }
    throw Error('browser');
}

export async function run(frame,item){
    if (item.id === 'path-equivalence') {
        prior=null;
        const content='"A\\nB"';
        for(const dropped of [false,true]){
            const view=await open(frame,item);
            await view.ready();
            view.choose(content,'desk.json',dropped);
            await until(()=>view.result()==='A\nB');
            ok(view.source()===content,'selection');
            await view.save('desk_unescaped.txt','A\nB');
            if (dropped) {
                view.choose('"Unexpected"','other.csv',true);
                await until(()=>shown(view.get('FileError')),'recovery');
                await paint();
                ok(view.source()===content && view.result()==='A\nB','selection');
                view.choose('"Second"','second.json',true);
                await until(()=>view.result()==='Second','preview');
                await view.save('second_unescaped.txt','Second');
                ok(view.source()==='"Second"' && view.result()==='Second','selection');
            }
        }
        return;
    }
    const {id}=item;
    if(item.slot!==undefined){
        const ui=await open(frame,item);
        await startup(ui,item);
        if(item.slot===0)prior=ui;
        return;
    }
    if(id==='plain-box'){
        ok(shown(prior.get('Source'))&&!prior.get('SourceEditor').querySelector('.cm-content'),'initial');
        prior.paste('"Text only"');
        ok(prior.write()==='Text only','copy');
        return;
    }
    if(id==='amend-plain'){
        const {win,clear,get,choose,click,save,result}=prior;
        clear();
        click('Encode');
        const data='notebook\r\npage\rline\nink';
        choose(data,'desk.txt');
        await until(()=>result()===JSON.stringify(data));
        await save('desk_escaped.json',JSON.stringify(data));
        const field=get('Source');
        ok(shown(field)&&!get('SourceEditor').querySelector('.cm-content'),'initial');
        field.focus();
        field.setSelectionRange(9,13);
        const event=type=>new win.InputEvent(type,{data:'index',inputType:'insertText',bubbles:true});
        field.dispatchEvent(event('beforeinput'));
        field.setRangeText('index',9,13,'end');
        field.dispatchEvent(event('input'));
        await save('desk_escaped.json',JSON.stringify('notebook\r\nindex\rline\nink'));
        prior=null;
        return;
    }
    const special=['phone','keys','locale','swap-width','another'].includes(id);
    let ui=!special&&prior;
    if(ui){
        ok(ui.doc===frame.contentDocument,'navigation');
        ui.clear();
        ui.click('Decode');
    }else {
        ui=await open(frame,item);
        await ui.ready();
    }
    prior=special?null:ui;
    if(special)return activity(ui,id);
    if(item.operation)return apply(ui,item);
    return other(ui,id);
}
