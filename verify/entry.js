import {pages} from './plan.js';
import {ok, until, picker, intercept, typeIn, shown, during, paint} from './controls.js';

export async function open(frame,item){
    localStorage.removeItem('phcode-language');
    const path=item.id==='read-help'?pages.find(p=>p.lang==='fr').path:pages[0].path;
    const old=frame.contentDocument;
    frame.width=['phone','keys','turn','translate','scroll','first-example'].includes(item.id)?352:1120;
    frame.height=810;
    frame.src=(item.slot===6?'/outage':'')+path;
    await until(()=>{
        const d=frame.contentDocument;
        return d && d!==old && d.location.pathname.endsWith(path) && d.getElementById('htPanel') && d.querySelector('footer');
    },'navigation');
    const doc=frame.contentDocument,win=doc.defaultView;
    ok(doc.querySelector('.tools-cta-actions a[data-destination=downloads]')?.href===new URL(item.slot===6?'/outage/downloads.html':'/downloads.html',doc.URL).href,'controls');
    const get=part=>doc.getElementById('ht'+part);
    const tools=intercept(win);
    const click=part=>{
        const el=get(part);
        ok(shown(el)&&!el.disabled,'controls');
        el.click();
    };
    const change=(part,value)=>{
        const el=get(part);
        ok(shown(el)&&!el.disabled,'controls');
        el.value=String(value);
        ok(el.value===String(value),'selection');
        el.dispatchEvent(new win.Event('change',{bubbles:true}));
    };
    const source=()=>get('Input').value, result=()=>get('Fallback').value;
    const paste=value=>typeIn(doc,get('Input'),value);
    const choose=(parts,name='rows.csv',drop=false)=>picker(doc,get(drop?'Input':'File'),parts,name,drop);
    const ready=()=>until(()=>doc.readyState==='complete'&&!get('Example').disabled,'load-timeout');
    const valid=()=>until(()=>result()&&!get('Copy').disabled&&!get('Download').disabled&&get('Error').hidden,'preview');
    const clear=()=>{
        if(shown(get('Clear')))click('Clear');
        ok(!source()&&!result()&&get('Name').hidden&&get('Separator').value==='auto'&&
            get('PreviewBtn').getAttribute('aria-pressed')==='true'&&shown(get('Example'))&&
            get('Download').disabled&&get('Copy').disabled&&get('Error').hidden&&!get('File').files.length,'reset');
    };
    const write=(deny=false)=>{
        ok(!get('Copy').disabled,'copy');
        return tools.write(get('Copy'),deny);
    };
    const save=async(name,expected)=>{
        ok(!get('Download').disabled);
        const item=tools.save(get('Download'));
        ok(item.name===name && item.blob.type.startsWith('text/markdown'),'labels');
        const bytes=new Uint8Array(await item.blob.arrayBuffer());
        const ref=new TextEncoder().encode(expected);
        ok(bytes.length===ref.length&&bytes.every((b,i)=>b===ref[i]),'preview');
    };
    return {doc,win,get,frame,click,change,paste,choose,source,result,ready,valid,clear,write,save};
}

export async function startup(ui,item){
    const {get,doc,click,ready,paste,choose,valid,result,source,write}=ui;
    const {id,slot}=item;
    if(slot===6){
        await ready();
        paste('Sort\nEarliest');
        await valid();
        click('CodeBtn');
        await during(slot,async()=>ok(shown(get('Fallback')),'initial'));
        await paint();
        ok(get('Fallback').readOnly&&shown(get('Fallback'))&&!get('Code').querySelector('.cm-content'),'selection');
        ok(write()==='| Sort |\n| --- |\n| Earliest |\n','copy');
        return;
    }
    let details;
    await during(slot,async()=>{
        if(id==='read-help'){
            details=doc.querySelector('.tool-faq-item');
            ok(!details.open,'initial');
            details.querySelector('summary').click();
            ok(details.open,'events');
            return;
        }
        ok(get('Example').disabled&&get('Download').disabled,'initial');
        if(slot===7||slot===8){
            ui.change('Separator',slot===7?'tab':'comma');
            if(slot===7)choose('Day\tID\nFri\t005','week.csv');
            return;
        }
        if(id==='first-example')return;
        if(id==='type-now'||id==='pick-last')paste('Sort\nEarly');
        if(id==='type-now')return;
        choose('Sort\nChosen');
        ok(get('File').files.length===1,'selection');
        if(id==='pick-last')return;
        paste(id==='blank-last'?'':'Sort\nLatest');
        ok(!get('File').files.length,'selection');
    });
    if(id==='first-example'){
        await until(()=>!get('Example').disabled);
        click('Example');
    }
    await ready();
    await paint();
    if(slot===7||slot===8){
        if(slot===8){
            const spanish=()=>doc.querySelector('button.language-option[data-lang="es"]:enabled');
            await until(spanish,'language-menu');
            spanish().click();
            await until(()=>doc.documentElement.lang==='es','language');
            ok(ui.frame.contentDocument===doc&&get('Separator').value==='comma','selection');
            choose('Day,ID\nFri,005','week.tsv');
        }
        await valid();
        await ui.save('week_table.md','| Day | ID |\n| --- | --- |\n| Fri | 005 |\n');
        return;
    }
    if(id==='read-help')ok(details.open&&doc.documentElement.lang.toLowerCase()==='fr','translation');
    else if(id==='first-example')ok(result().includes('Service')&&source().includes('Billing'),'preview');
    else if(id==='blank-last')ok(!source()&&!result()&&get('Download').disabled,'reset');
    else{
        await valid();
        const cell=({'type-now':'Early','pick-last':'Chosen','write-last':'Latest'})[id];
        ok(source()==='Sort\n'+cell&&result()==='| Sort |\n| --- |\n| '+cell+' |\n','sync');
        ok(get('Name').textContent===(id==='pick-last'?'rows.csv':''),'labels');
    }
}
