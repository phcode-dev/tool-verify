import {pages} from './plan.js';
import {ok,until,picker,typeIn,during,shown,intercept} from './controls.js';

export function cells(root){
    return Array.from(root.querySelectorAll('tr'),r=>Array.from(r.cells,x=>x.textContent));
}
export function equal(a,b){
    ok(JSON.stringify(a)===JSON.stringify(b),'preview');
}
export async function open(frame,item){
    localStorage.removeItem('phcode-language');
    const old=frame.contentDocument;
    frame.width=['phone','rotation','language','keyboard','button','help'].includes(item.id)?355:1120;
    frame.height=744;
    const path=item.id==='help'?pages.find(p=>p.lang==='fr').path:pages[0].path;
    frame.src=(item.slot===0?'/outage':'')+path;
    await until(()=>{
        const d=frame.contentDocument;
        return d&&d!==old&&d.location.pathname.endsWith(path)&&d.querySelector('#htPanel')&&d.querySelector('footer');
    },'navigation');
    const doc=frame.contentDocument,win=doc.defaultView;
    const get=id=>doc.getElementById('ht'+id);
    const source=get('Input');
    const ops=intercept(win);
    const edit=()=>get('Editor').querySelector('.cm-content')||source;
    const click=id=>{
        const node=get(id);
        ok(node&&!node.matches(':disabled')&&shown(node));
        node.click();
    };
    const choose=(body,name='bands.json',drop=false)=>picker(doc,drop?edit():get('File'),body,name,drop);
    const paste=value=>typeIn(doc,edit(),value);
    const wait=async()=>{
        await until(()=>!get('Download').disabled&&!get('Copy').disabled&&get('Preview').querySelector('table'),'preview');
        return cells(get('Preview'));
    };
    const ready=()=>until(()=>!get('Example').disabled&&(item.slot===0||edit()!==source),'controls');
    const parse=s=>new win.DOMParser().parseFromString(s,'text/html');
    async function save(name){
        const saved=ops.save(get('Download'));
        ok(saved.name===name&&saved.blob.type.startsWith('text/html'),'labels');
        const html=await saved.blob.text();
        ok(/^<!doctype html>/i.test(html),'preview');
        return parse(html);
    }
    return {frame,doc,win,get,source,ops,edit,click,choose,paste,wait,ready,parse,save};
}

export async function startup(ui,item){
    const {doc,get,source,ready,click,choose,wait,paste}=ui;
    const draft=n=>JSON.stringify({aisle:n});
    const revise=item.id==='edit-last',erase=item.id==='erase-last';
    const select=item.id==='keep-range';
    let guide;
    await during(item.slot,async()=>{
        if(item.id==='button'){
            const picker=get('File'),control=picker.closest('label');
            ok(shown(control)&&!picker.disabled);
            let opened=false;
            picker.addEventListener('click',event=>{opened=true;event.preventDefault()},{once:true});
            control.click();
            ok(opened,'selection');
            choose(draft(31));
            ok(picker.files[0]?.name==='bands.json'&&!source.value,'selection');
            return;
        }
        if(item.id==='help'){
            await until(()=>!get('Example').disabled);
            guide=doc.querySelector('.tool-faq details:not([open])');
            ok(guide);guide.querySelector('summary').click();
            return;
        }
        if(item.id==='plain'){paste(draft(35));return}
        if(select){
            source.focus();paste(draft(31));source.setSelectionRange(9,11);
        }else if(revise||erase){
            choose(draft(18));paste(erase?'':draft(31));
        }else{
            paste(draft(18));choose(draft(31));
        }
    });
    if(item.slot===0)await during(1,()=>ok(shown(source),'controls'));
    if(select){
        await during(3,()=>ok(doc.activeElement===source&&source.selectionStart===9&&source.selectionEnd===11,'selection'));
        await until(()=>doc.readyState==='complete');
        ok(shown(source)&&doc.activeElement===source,'selection');
        source.blur();
    }
    await ready();
    if(guide){
        await until(()=>doc.querySelector('.language-option.active')?.dataset.lang==='fr');
        ok(guide.open,'events');
    }else if(erase){
        ok(!source.value&&get('Download').disabled&&get('Copy').disabled,'reset');
    }else{
        const n=item.id==='plain'?35:31;
        equal(await wait(),[['aisle'],[String(n)]]);
        ok(source.value===draft(n),'selection');
        if(item.id==='plain')ok(shown(source),'controls');
        if(item.id==='button')ok(get('Name').textContent==='bands.json'&&!get('File').files.length,'selection');
        if(item.id==='pick-last')ok(get('Name').textContent==='bands.json','selection');
    }
}
