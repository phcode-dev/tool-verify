import {pages} from './plan.js';
import {ok,until,shown,during,picker,typeIn,paint} from './controls.js';

export const first='<p>Portland</p>', second='<h2>Seaside</h2>', sheet='stops.html';

export async function open(frame,item) {
    localStorage.removeItem('phcode-language');
    const old=frame.contentDocument;
    const path=item.id==='help'?pages.find(p=>p.lang==='fr').path:pages[0].path;
    frame.width=['phone','keys','narrow','locale','rtl'].includes(item.id)?363:1096;
    frame.height=808;
    frame.src=(item.slot===0?'/outage':'')+path;
    await until(()=>{
        const doc=frame.contentDocument;
        return doc&&doc!==old&&doc.location.pathname.endsWith(path)&&doc.getElementById('printDesk')&&doc.querySelector('footer');
    },'navigation');
    const doc=frame.contentDocument, win=doc.defaultView;
    const get=id=>doc.getElementById(id);
    const choose=(body=first,name=sheet,drop=false)=>{
        const target=drop===true?(get('source').querySelector('.cm-content')||get('rawHtml')):drop||get('htmlFile');
        picker(target.ownerDocument,target,body,name,!!drop);
    };
    const raw=get('rawHtml'), button=get('printHtml');
    const paste=text=>{
        const editor=get('source').querySelector('.cm-content');
        if(editor&&editor.textContent) {
            editor.focus();
            // Use the editor's own select-all binding before replacement.
            const selectAll=metaKey=>!editor.dispatchEvent(new win.KeyboardEvent('keydown',{
                key:'a',code:'KeyA',keyCode:65,ctrlKey:!metaKey,metaKey,bubbles:true,cancelable:true
            }));
            ok(selectAll(true)||selectAll(false),'selection');
        }
        typeIn(doc,editor||raw,text);
    };
    const ready=async()=>{
        await until(()=>doc.readyState==='complete'&&!get('exampleHtml').disabled,'load-timeout');
        if(item.slot!==0)await until(()=>get('source').querySelector('.cm-content'),'load-timeout');
    };
    const message=get('progressPrint'), name=()=>get('htmlFilename').textContent;
    const page=()=>get('htmlPreview')?.contentDocument;
    const content=()=>page()?.body?.textContent;
    const preview=async(text)=>{
        await until(()=>!button.disabled&&content()?.includes(text),'preview');
        const f=get('htmlPreview');
        ok(!f.sandbox.contains('allow-scripts')&&f.sandbox.contains('allow-modals')&&
           f.dataset.clarityMask==='true'&&raw.dataset.clarityMask==='true','preview');
        return page();
    };
    const failed=async()=>{
        await until(()=>message.dataset.state==='error','feedback');
        ok(message.textContent.trim(),'feedback');
    };
    const keep=()=>{
        const label=name(), source=raw.value, print=page(), bytes=content();
        ok(label&&source&&print&&bytes,'initial');
        return ()=>ok(doc===frame.contentDocument&&source===raw.value&&name()===label&&
            page()===print&&content()===bytes&&!button.disabled,'sync');
    };
    const clear=()=>{
        get('clearHtml').click();
        ok(raw.value===''&&!page()&&!name()&&button.disabled,'reset');
    };
    return {frame,doc,win,get,choose,raw,button,name,paste,ready,message,page,content,preview,failed,keep,clear};
}

// Intercept only the final request to the host print dialog. The application
// still prepares, loads and selects the actual sandboxed print document.
export async function present(ui,kind='dismiss') {
    const {button,page,get,failed}=ui;
    const doc=page(), w=doc.defaultView;
    ok(!button.disabled&&typeof w.print==='function','initial');
    const original=w.print;
    let calls=0, valid=false;
    try {
        w.print=kind==='unavailable'?undefined:()=>{
            calls++;
            valid=doc===page()&&get('printDesk').hasAttribute('data-printing')&&button.disabled;
            if(kind==='failure')throw Error('denied');
        };
        button.click();
        if(kind!=='dismiss')await failed();
        await until(()=>!button.disabled,'reset');
        ok(!get('printDesk').hasAttribute('data-printing')&&
           (kind==='unavailable'?calls===0:calls===1&&valid),'events');
    } finally { w.print=original; }
}

export async function delayed(ui,item){
    const {get,doc,choose,raw,paste,ready,preview,button,name}=ui;
    let faq;
    if(item.script!==undefined)await during(item.script,async()=>ok(get('exampleHtml').disabled));
    await during(item.slot,async()=>{
        if(item.id==='help'){
            faq=doc.querySelector('.tool-faq-item');
            ok(!faq.open,'initial');
            faq.querySelector('summary').click();
            return ok(faq.open,'events');
        }
        ok(button.disabled&&shown(raw),'initial');
        if(item.id==='native'||item.id==='delay')return paste(first);
        ok(get('exampleHtml').disabled,'initial');
        if(item.id==='firstText')paste(first);
        else choose(first);
        choose(second,'map.htm',true);
        if(item.id==='revise'||item.id==='erase')paste(first);
        if(item.id==='erase')paste('');
        ok(get('htmlFile').files.length===(['revise','erase'].includes(item.id)?0:1),'selection');
    });
    if(item.slot===0)await during(1,async()=>ok(shown(raw)));
    await ready();await paint();
    if(item.id==='help')return ok(faq.open&&doc.documentElement.lang==='fr','events');
    if(item.id==='erase')return ok(!raw.value&&!name()&&button.disabled&&!ui.page(),'reset');
    const last=['early','firstText'].includes(item.id);
    await preview(last?'Seaside':'Portland');
    ok(raw.value===(last?second:first),'sync');
    if(last)ok(name()==='map.htm','selection');
    if(item.id==='native')ok(shown(raw)&&!doc.querySelector('#source .cm-content'),'selection');
    if(item.id==='delay')ok(doc.querySelector('#source .cm-content').textContent.includes('Portland'),'sync');
}
