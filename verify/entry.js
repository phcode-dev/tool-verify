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
        return item.blob;
    };
    return {frame,doc,win,get,click,view,paste,choose,source,result,ready,clear,write,save};
}

const node=n=>JSON.stringify({['cell'+n]:true});
const declaration=n=>'export interface Root {\n    cell'+n+': boolean;\n}';
export async function startup(ui,item) {
    const {get,choose,source,result,paste,doc,ready,win}=ui;
    let faq;
    const native=get('Source');
    await during(item.slot,async()=>{
        if(item.id==='read-help'){
            faq=doc.querySelector('.tool-faq-item');
            ok(!faq.open,'initial');
            faq.querySelector('summary').click();
            ok(faq.open,'events');
            return;
        }
        ok(get('Example').disabled && get('Download').disabled,'initial');
        if(item.slot===0){paste(node(71));return;}
        if(item.slot===2){paste(node(45));native.focus();native.setSelectionRange(6,8);return;}
        paste(node(43));
        choose(node(71));
        picker(doc,native,node(72),'later.json',true);
        ok(get('File').files.length===1 && get('File').files[0].name==='later.json','selection');
        if(item.id==='revise-last')paste(node(73));
        if(item.id==='blank-last'){paste(node(74));paste('');}
        ok(get('File').files.length===(item.id==='pick-last'?1:0),'selection');
    });
    if(item.slot===0)await during(1,async()=>ok(shown(native)));
    if(item.slot===2){
        await during(3,async()=>{
            await until(()=>result()===declaration(45));
            ok(doc.activeElement===native&&native.selectionStart===6&&native.selectionEnd===8,'selection');
        });
        await until(()=>get('ResultEditor').querySelector('.cm-content'));
        ok(shown(native)&&doc.activeElement===native&&native.selectionStart===6&&native.selectionEnd===8,'selection');
        native.setRangeText('68',6,8,'end');
        native.dispatchEvent(new win.Event('input',{bubbles:true}));
        await until(()=>result()===declaration(68));
        native.blur();
        await ready();
        ok(!shown(native)&&source()===node(68)&&get('SourceName').textContent==='source.json','sync');
        const field=get('SourceEditor').querySelector('.cm-content');
        field.focus();
        const shortcut=key=>field.dispatchEvent(new win.KeyboardEvent('keydown',{key,ctrlKey:!(/Mac|iPhone|iPad/.test(win.navigator.platform)),metaKey:/Mac|iPhone|iPad/.test(win.navigator.platform),bubbles:true,cancelable:true}));
        ok(!shortcut('a'),'events');
        paste(node(72));
        await until(()=>result()===declaration(72),'preview');
        ok(!shortcut('z'),'events');
        await until(()=>result()===declaration(68),'sync');
        return ui.save('types.ts',declaration(68));
    }
    await ready();
    if(faq){
        await until(()=>doc.documentElement.lang.toLowerCase()==='fr','translation');
        ok(faq.open,'events');
    }else if(item.id==='blank-last')ok(!source()&&!result()&&get('Copy').disabled,'reset');
    else {
        const n=item.slot===0?71:item.id==='revise-last'?73:72;
        await until(()=>result()===declaration(n),'preview');
        ok(source()===node(n),'sync');
        if(item.id==='pick-last')ok(get('SourceName').textContent==='later.json','selection');
    }
}
