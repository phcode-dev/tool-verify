import { pages } from './plan.js';
import { ok, until, picker, intercept, typeIn, shown, during, paint } from './controls.js';

export async function open(frame, item) {
    localStorage.removeItem('phcode-language');
    const path = item.id === 'read-help' ? pages.find(p=>p.lang==='fr').path : pages[0].path;
    const old = frame.contentDocument;
    frame.width = ['phone','keys','another','swap-width','locale','first-example'].includes(item.id) ? 363 : 1140;
    frame.height = 807;
    frame.src = (item.slot === 0 ? '/outage' : '') + path;
    await until(() => {
        const d=frame.contentDocument;
        return d && d!==old && d.location.pathname.endsWith(path) && d.getElementById('hdPanel') && d.querySelector('footer');
    },'navigation');
    const doc=frame.contentDocument, win=doc.defaultView;
    ok(doc.querySelector('.tools-cta-actions a[data-destination=downloads]')?.href===new URL(item.slot===0?'/outage/downloads.html':'/downloads.html',doc.URL).href,'controls');
    const get=part=>doc.getElementById('hd'+part);
    const tools=intercept(win);
    const click=part=>{
        const node=get(part);
        ok(node && !node.matches(':disabled') && shown(node));
        node.click();
    };
    const view=side=>{
        if (shown(get('Show'+side)) && get('Show'+side).getAttribute('aria-selected')!=='true') click('Show'+side);
        ok(!get(side+'Pane').hidden,'layout');
    };
    const paste=text=>{
        view('Source');
        typeIn(doc, get('SourceEditor').querySelector('.cm-content') || get('Source'), text);
    };
    const choose=(text,name='brief.json',drop=false)=>picker(doc,drop?get('SourceEditor').querySelector('.cm-content'):get('File'),text,name,drop);
    const source=()=>get('Source').value, result=()=>get('Result').value;
    const ready=async()=>{
        await until(()=>doc.readyState==='complete'&&!get('Example').disabled,'load-timeout');
        if (item.slot!==0) await until(()=>get('SourceEditor').querySelector('.cm-content'),'load-timeout');
    };
    const clear=()=>{
        view('Source');
        if (!get('Clear').disabled) click('Clear');
        ok(!source() && !result() && !get('Example').hidden && get('Download').disabled && get('Copy').disabled, 'reset');
    };
    const write=(deny=false)=>{
        view('Result');
        ok(!get('Copy').disabled);
        return tools.write(get('Copy'),deny);
    };
    const save=async (name,expected)=>{
        view('Result');
        ok(!get('Download').disabled);
        const item=tools.save(get('Download'));
        ok(item.name===name,'labels');
        const bytes=new Uint8Array(await item.blob.arrayBuffer());
        const original=new TextEncoder().encode(expected);
        ok(bytes.length===original.length && bytes.every((b,i)=>b===original[i]),'preview');
        ok(item.blob.type.startsWith('application/xml'),'selection');
        return new TextDecoder('utf-8',{fatal:true}).decode(bytes);
    };
    return {frame,doc,win,get,click,view,paste,choose,source,result,ready,clear,write,save};
}

// Delay the actual entry script and the editor independently. Read visible fields after the hold.
export async function startup(ui, item, first, second, check) {
    const {get,choose,source,result,paste,doc,ready}=ui;
    let help;
    if (item.script!==undefined) await during(item.script,async()=>ok(get('Example').disabled,'initial'));
    await during(item.slot,async()=>{
        if (item.id==='read-help'){
            help=doc.querySelector('.tool-faq-item');
            ok(!help.open,'initial');
            help.querySelector('summary').click();
            return ok(help.open,'events');
        }
        ok(get('Download').disabled,'initial');
        if (item.id==='mount' || item.slot===0) {
            ok(shown(get('Source')),'initial');
            return paste(first);
        }
        ok(get('Example').disabled,'initial');
        choose(first);
        picker(doc,get('Source'),second,'later.json',true);
        ok(get('File').files.length===1 && get('File').files[0].name==='later.json','selection');
        if(item.id==='revise')paste(first);
        if(item.id==='erase'){paste(first);paste('');}
        ok(get('File').files.length===(item.id==='last'?1:0),'selection');
    });
    if (item.slot===0) await during(1,async()=>ok(shown(get('Source'))));
    await ready();
    if(help){
        await until(()=>doc.documentElement.lang.toLowerCase()==='fr','translation');
        ok(help.open,'events');
    } else if(item.id==='erase') ok(!source()&&!result()&&get('Copy').disabled,'reset');
    else {
        const last=item.id==='last';
        await until(()=>result()&&!get('Download').disabled,'preview');
        ok(source()===(last?second:first),'sync');
        check(result(),last);
        if(item.slot===0) ok(shown(get('Source'))&&!get('SourceEditor').querySelector('.cm-content'),'initial');
        if(item.id==='mount') ok(get('SourceEditor').querySelector('.cm-content')?.textContent.includes('first'),'sync');
        if(last) ok(get('SourceName').textContent==='later.json','selection');
    }
}
