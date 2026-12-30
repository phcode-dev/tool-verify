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
    const choose=(text,name='shape.json',drop=false)=>picker(doc,drop?get('SourceEditor').querySelector('.cm-content'):get('File'),text,name,drop);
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
        ok(item.blob.type.startsWith(name.endsWith('.json')?'application/json':'text/plain'),'selection');
    };
    return {frame,doc,win,get,click,view,paste,choose,source,result,ready,clear,write,save};
}

export async function startup(ui,item) {
    const {doc,get,click,paste,choose,result,source,ready}=ui;
    const id=item.id;
    let details;
    await during(item.slot,async()=>{
        if (id==='read-help') {
            details=doc.querySelector('.tool-faq-item');
            ok(!details.open,'initial');
            details.querySelector('summary').click();
            ok(details.open,'events');
            return;
        }
        ok(get('Example').disabled && get('Download').disabled,'initial');
        if (id==='first-example') return;
        if (id==='warm-value'||id==='pick-last') paste('"Sketch"');
        if (id==='warm-value') return;
        choose('"Plan"');
        ok(get('File').files.length===1,'selection');
        if (id==='pick-last') return;
        paste(id==='blank-last'?'':'"Proof"');
        ok(!get('File').files.length,'selection');
    });
    if (item.slot===0) await during(1,async()=>ok(shown(get('Source'))));
    if (id==='first-example') {
        await until(()=>!get('Example').disabled);
        click('Example');
    }
    await ready();
    await paint();
    if (id==='read-help') {
        ok(details.open && doc.documentElement.lang.toLowerCase()==='fr','translation');
    } else if (id==='first-example') {
        ok(result() && result()===JSON.parse(source()),'preview');
    } else if (id==='blank-last') {
        ok(!source()&&!result()&&get('Download').disabled,'reset');
    } else {
        const expected=({'warm-value':'Sketch','pick-last':'Plan','revise-last':'Proof'})[id];
        await until(()=>result()===expected,'selection');
        ok(source()===JSON.stringify(expected),'sync');
    }
}
