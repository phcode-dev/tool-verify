import {open,startup} from './entry.js';
import {ok,until,paint,pause,shown} from './controls.js';
import {activity} from './locales.js';

async function apply(ui,item){
    const {get,change,choose,paste,source,result,write,save,valid}=ui;
    const {origin,cut,horizontal,action}=item;
    const mode=({guess:'auto',commas:'comma',tabs:'tab'})[cut];
    const align=horizontal==='none'?'':horizontal;
    const rule=({none:'---',left:':---',right:'---:',center:':---:'})[horizontal];
    const tab=cut==='tabs'||(cut==='guess'&&origin==='tsv');
    const input=['Field','Value\nPage','009'].join(tab?'\t':',');
    const text='| Field | Value |\n| --- | '+rule+' |\n| Page | 009 |\n';
    change('Separator',mode);
    if(origin==='typed')paste(input);
    else choose(input,'report.v3.'+origin);
    await valid();
    change('Column',1);
    change('Align',align);
    ok(source()===input&&result()===text&&get('Separator').value===mode,'sync');
    const cells=get('Preview').querySelectorAll('td');
    ok(cells.length===2&&cells[1].textContent==='009'&&cells[1].style.textAlign===(align||'start'),'preview');
    if(action==='write')ok(write()===text,'copy');
    else await save(origin==='typed'?'table.md':'report.v3_table.md',text);
}


const rows={
    cells:['Build\tTime\nLocal\t1',2,2,'1'],
    choose:['Code\tPlace\n13\tWest, Lake',2,2,'West, Lake'],
    'just-rows':['11,06\n14,01',2,2,'01'],
    city:['Name,Locale\nChris,"South, West"',2,2,'South, West'],
    dialog:['Stage\n"Call ""Now"""',2,1,'Call "Now"'],
    lines:['Part,Note\n2,"Up\nDown"',2,2,'Up\nDown','Up&#xA;Down'],
    space:['Project,Slot\nEarliest," A "',2,2,' A ','&#32;A&#32;'],
    digits:['Item\n00047',2,1,'00047'],
    special:['Text\nA|B',2,1,'A|B','A\\|B'],
    anchor:['Read\n[cat](a)',2,1,'[cat](a)','\\[cat]\\(a)'],
    script:['English,Name\nWord,നദി ☀',2,2,'നദി ☀'],
    dos:['Item,Set\r\n12,3\r\n',2,2,'3'],
    signature:['\ufeffCode,Turn\nS,02',2,2,'02'],
    'single-value':['Key\n'+'H'.repeat(16384),2,1,'H'.repeat(16384)]
};

async function delayed(ui) {
    const {win,choose,result,paste,valid,source,get}=ui;
    let release,started=false,done=false;
    const old=win.File.prototype.arrayBuffer;
    const lock=new Promise(resolve=>release=resolve);
    win.File.prototype.arrayBuffer=async function(){
        const data=await old.call(this);
        started=true;
        await lock;
        done=true;
        return data;
    };
    try{
        choose('L\nOld');
        await until(()=>started);
        paste('L\nNew');
        release();
        await until(()=>done);
        await valid();
        ok(source()==='L\nNew' && result()==='| L |\n| --- |\n| New |\n'&&get('Name').hidden,'sync');
        await ui.save('table.md',result());
    }finally{
        release();
        win.File.prototype.arrayBuffer=old;
    }
}

async function other(ui,id){
    const {win,doc,get,paste,click,change,choose,save,write,clear,valid,result,source}=ui;
    const empty=()=>ok(get('Download').disabled&&get('Copy').disabled&&!result()&&!get('Preview').children.length,'reset');
    const issue=async(name,num=2)=>{
        await until(()=>shown(get('Error')),'recovery');
        ok(get('Error').textContent===get('Message-'+name).textContent.replace('{row}',num),'recovery');
        empty();
    };
    const table=()=>get('Preview').querySelector('table');
    if(['from-csv','from-tsv','stay-manual'].includes(id)){
        const comma=id==='from-csv';
        const first=comma?',':'\t';
        if(id==='stay-manual')change('Separator','tab');
        choose('Task'+first+'Code\nPrint'+first+'2',comma?'june.csv':'june.tsv');
        await valid();
        ok(table().rows[1].cells.length===2,'preview');
        paste('');
        ok(!get('Name').textContent&&get('Download').disabled,'reset');
        ok(get('Separator').value===(id==='stay-manual'?'tab':'auto'),'selection');
        const next=id==='from-tsv'?',':'\t';
        paste('Color'+next+'Price\nRed'+next+'020');
        await valid();
        ok(table().rows[1].cells.length===2,'preview');
        await save('table.md','| Color | Price |\n| --- | --- |\n| Red | 020 |\n');
        return;
    }
    if(id in rows){
        const [input,count,width,last,display=last]=rows[id];
        if(id==='choose')change('Separator','tab');
        if(id==='signature')choose(input);
        else paste(input);
        await valid();
        const grid=table();
        ok(grid.rows.length===count&&grid.rows[1].cells.length===width,'preview');
        ok(grid.tHead.rows[0].cells[0].scope==='col'&&grid.rows[1].cells[width-1].textContent===last,'preview');
        ok(!grid.querySelector('a,script,iframe')&&result().includes(display)&&write()===result(),'copy');
        if(id==='special'){
            paste('Value\n:leaf: ==date== $x$\na\u2028b\n\u00a0Us\u00a0');
            await valid();
            await save('table.md','| Value |\n| --- |\n| \\:leaf: \\==date\\== \\$x\\$ |\n| a&#x2028;b |\n| &#160;Us&#160; |\n');
        }
        if(id==='signature')ok(result().startsWith('| Code |'),'preview');
        return;
    }
    if(id==='two-ways'){
        paste('A,B\tC\nD,E\tF');
        await issue('ambiguous');
        change('Separator','comma');
        await valid();
        ok(table().rows[1].cells[1].textContent==='E\tF','selection');
        return;
    }
    if(id==='slow-file')return delayed(ui);
    const bad={
        jagged:['width','A,B\nD'],'broken-quote':['quotes','A\n"B'],
        blank:['empty',' \t  '],zero:['characters','X\n\u0000'],
        encoding:['characters',new Uint8Array([0xed,0xbf,0xbf])],
        'wrong-file':['file','x\n1','note.txt'],
        above:['bytes','z'.repeat(524289)]
    };
    if(id in bad){
        const [code,data,name]=bad[id];
        choose(data,name);
        await issue(code);
        if(id==='zero'){
            paste('Shelf\nA2');
            await valid();
            clear();
            paste('Shelf\nA\u000b8');
            await issue('characters');
        }
        return;
    }

    if(id==='exact'){
        const input='L\n'+'x'.repeat(524284)+'é';
        choose(input);
        await valid();
        ok(source()===input&&result().endsWith('é |\n'),'preview');
        await save('rows_table.md','| L |\n| --- |\n| '+input.slice(2)+' |\n');
        return;
    }
    if(['many','tall','columns','scroll'].includes(id)){
        const [height,width,reason]=({
            many:[100,100,'cells'],tall:[2000,1,'rows'],
            columns:[2,128,'columns'],scroll:[2,23,'']
        })[id];
        const line=Array(width).fill('Data').join(',');
        const value=Array(height).fill(line).join('\n');
        paste(value);
        await valid();
        ok(table().rows.length===height&&table().rows[height-1].cells.length===width,'preview');
        ok(result().split('\n').length===height+2,'preview');
        if(!reason){
            await paint();
            const box=get('Preview');
            ok(box.scrollWidth>box.clientWidth&&doc.documentElement.scrollWidth<=win.innerWidth+1,'bounds');
        }else{
            paste(reason==='columns'?line+',Last':value+'\n'+line);
            await issue(reason);
        }
        return;
    }
    if(id==='tour'||id==='empty'){
        click('Example');
        ok(result().includes('A\\|B')&&table().rows.length===5&&write()===result(),'copy');
        if(id==='empty'){
            change('Column',1);
            change('Align','center');
            clear();
            empty();
            click('Example');
            ok(!get('Align').value&&get('Column').value==='0'&&!result().split('\n')[1].includes(':'),'reset');
        }
        return;
    }
    if(id==='stem'){
        choose('Count\n045','build?me.v4.CSV');
        await valid();
        await save('build_me.v4_table.md','| Count |\n| --- |\n| 045 |\n');
        for (const [source,stem] of [
            ['🏡'.repeat(62), '🏡'.repeat(56)+'_table'],
            ['alt\u2069route', 'alt_route_table'],
            ['NUL', 'table']
        ]) {
            const next=source+'.csv';
            choose('House\n072',next);
            await until(()=>get('Name').textContent===next,'selection');
            await valid();
            await save(stem+'.md','| House |\n| --- |\n| 072 |\n');
        }
        return;
    }

    if(id==='stale'){
        paste('A\nB');
        await valid();
        paste('A\nC');
        empty();
        await valid();
        ok(write()==='| A |\n| --- |\n| C |\n','copy');
        return;
    }
    if(id==='blocked'||id==='retry'){
        paste('Key\nGreen');
        await valid();
        write(true);
        const alert=()=>doc.querySelector('.tool-error[role=alert]:not([hidden])');
        await until(alert,'copy');
        ok(alert().textContent&&result().includes('Green'),'copy');
        if(id==='retry'){
            ok(write()==='| Key |\n| --- |\n| Green |\n','copy');
            await until(()=>!alert(),'copy');
        }else await save('table.md','| Key |\n| --- |\n| Green |\n');
        return;
    }
    if(id==='private'){
        const marker='sample-19017';
        const start=win.performance.now();
        choose(marker+'\n1',marker+'.csv');
        await valid();
        click('CodeBtn');
        await until(()=>get('Code').querySelector('.cm-content'),'load-timeout');
        for(const k of ['Name','Input','File','Preview','Column','Fallback','Code','Error'])
            ok(get(k).closest('[data-clarity-mask="true"]'),'layer');
        ok(!doc.location.href.includes(marker),'layer');
        await pause(50);
        ok(!win.performance.getEntriesByType('resource').some(x=>x.startTime>=start&&x.name.includes(marker)),'layer');
        for(const store of [win.localStorage,win.sessionStorage])
            ok(!Object.keys(store).some(k=>String(store.getItem(k)).includes(marker)),'layer');
        return;
    }
    throw Error('browser');
}

let previous;
export async function run(frame,item){
    if (item.id === 'path-equivalence') {
        previous=null;
        const content='Tree,Count\nPine,08';
        for(const dropped of [false,true]){
            const view=await open(frame,item);
            await view.ready();
            view.choose(content,'lake.csv',dropped);
            await view.valid();
            ok(view.source()===content,'selection');
            await view.save('lake_table.md','| Tree | Count |\n| --- | --- |\n| Pine | 08 |\n');
        }
        return;
    }
    const {id}=item;
    if(item.slot!==undefined){
        previous=null;
        return startup(await open(frame,item),item);
    }
    const sequence=['move','position','code','translate','turn','swap','keep','keys','phone'].includes(id);
    const solo=sequence||['scroll','jagged','broken-quote','blank','zero','encoding','wrong-file','above','private','many','exact'].includes(id);
    let ui=!solo&&previous;
    previous=null;
    if(ui){
        ok(ui.doc===frame.contentDocument,'navigation');
        ui.clear();
    }else{
        ui=await open(frame,item);
        await ui.ready();
    }
    if(!solo)previous=ui;
    if(item.origin)return apply(ui,item);
    if(sequence)return activity(ui,id);
    return other(ui,id);
}
