import {start} from './entry.js';
import {check,same,until,set,click,visible,paint} from './controls.js';
import {pages} from './plan.js';

const tea='export default function App(){return <p>Tea house</p>}';
const sample="import {useEffect} from 'react';export default function App(){useEffect(()=>console.log('Brew',getComputedStyle(document.querySelector('main')).color),[]);return <main>Afternoon</main>}";
const style='main{color:rgb(12,34,56)}';
const sleep=t=>new Promise(done=>setTimeout(done,t));
const idPrefix='reactPlayground';
const key=(node,k,mod=false)=>{
    node.focus();
    const w=node.ownerDocument.defaultView;
    const apple=/Mac|iPad|iPhone|iPod/.test(w.navigator.platform);
    node.dispatchEvent(new w.KeyboardEvent('keydown',{key:k,code:k==='a'?'KeyA':k,
        keyCode:k==='a'?65:k==='Enter'?13:0,metaKey:mod&&apple,ctrlKey:mod&&!apple,bubbles:true,cancelable:true}));
};
async function open(frame,{id,slot,width=1240,lang}={}){
    const meter={count:0};
    function intercept(doc) {
        const w=doc.defaultView;
        check(doc.querySelector('#reactPlaygroundRun:disabled'),'initial');
        if(id==='simple-editor'){
            doc.getElementById(idPrefix+'EditorHost').appendChild=()=>{throw Error('unavailable');};
        }else if(id==='no-observer'){
            Object.defineProperty(w,'ResizeObserver',{configurable:true,value:undefined});
        }else{
            const Native=w.Worker;
            w.Worker=class extends Native{
                constructor(url,opts){
                    const compiler=String(url).includes('react-playground-compiler-');
                    if(compiler&&id==='compiler-unavailable')throw Error('unsupported');
                    super(url,opts);
                    if(compiler){
                        meter.count++;
                        if(id==='reload'&&meter.count===1){
                            // Withhold the first completed compilation to exercise the timeout.
                            this.addEventListener('message',e=>{
                                if(e.data?.type==='compile-result')e.stopImmediatePropagation();
                            });
                        }
                    }
                }
            };
        }
    }
    const {get,doc,win,language}=await start(frame,'#reactPlaygroundRun',{
        lang,width,slot,early:slot===undefined?null:intercept
    });
    const el=k=>get(idPrefix+k), state=()=>el('Status').dataset.state;
    const screen=()=>doc.querySelector('.react-playground-preview-frame.is-visible');
    const wait=status=>until(()=>state()===status,'load-timeout',18000);
    const pane=k=>{
        const btn=el(k+'Tab');
        if(visible(btn)&&btn.getAttribute('aria-selected')!=='true')click(btn);
    };
    const file=k=>{pane('Code');click(el(k+'Tab'));};
    const source=()=>doc.querySelector('.cm-content')||el('Fallback');
    const value=()=>source().value??Array.from(source().querySelectorAll('.cm-line')).map(x=>x.textContent).join('\n');
    async function edit(text){
        pane('Code');
        const field=source();check(visible(field),'selection');
        if(field===el('Fallback'))set(field,text);
        else{
            key(field,'a',true);
            const data=new win.DataTransfer();
            data.setData('text/plain',text);
            const event=new win.Event('paste',{bubbles:true,cancelable:true});
            Object.defineProperty(event,'clipboardData',{value:data});
            field.dispatchEvent(event);
        }
        await until(()=>value().includes(text.slice(0,16)),'selection');
        check(value().trim().startsWith(text.slice(0,16)),'selection');
    }
    function pause(){
        if(el('AutoRun').checked)click(el('AutoRun'));
        check(!el('AutoRun').checked);
    }
    async function run(text,status='success'){
        if(text!==undefined)await edit(text);
        await until(()=>!el('Run').disabled);
        click(el('Run'));await wait(status);
    }
    const log=()=>el('Console').textContent;
    const issue=()=>el('Problems').textContent;
    const view=el('Viewport'),scale=()=>Number(el('PreviewCanvas').dataset.scale);
    const choose=async width=>{
        pane('Preview');set(view,String(width));await paint();
        await until(()=>el('PreviewCanvas').dataset.requestedWidth===String(width),'layout');
    };
    if(id!=='compiler-unavailable'&&id!=='reload'){
        await wait('success');
        check(screen()&&screen().getAttribute('sandbox')==='allow-scripts','initial');
    }
    return {el,doc,win,state,screen,wait,pane,file,edit,source,value,pause,run,log,issue,language,choose,scale,view,meter};
}

async function pair(app){
    app.pause();await app.edit(sample);
    app.file('Styles');await app.edit(style);
    await app.run();await until(()=>app.log().includes('rgb(12, 34, 56)'),'css');
}
async function translated(app,item) {
    const {pause,pane,file,el,screen,language,edit,value,log,state}=app;
    const pending='export default function App(){return <main>Tomorrows menu</main>}';
    if(item.what==='pause')pause();
    else{
        await pair(app);
        if(item.what==='unrun'){
            file('App');await edit(pending);same(state(),'dirty');
        }
    }
    const first=screen(),before=first.srcdoc;
    await language(item.lang);
    check(!el('AutoRun').checked && screen()===first&&first.srcdoc===before,'active-language');
    if(item.what==='pause')return;
    check(log().includes('rgb(12, 34, 56)'),'preview');
    pane('Code');file('App');same(value(),item.what==='unrun'?pending:sample,'selection');
    file('Styles');same(value(),style,'css');
}
function practicalWidth(frame,width){frame.setAttribute('width',String(width));}
async function fits(app){
    await paint();
    const root=app.doc.documentElement;
    check(root.scrollWidth<=root.clientWidth+1,'overflow');
}
export async function run(frame,item) {
    const {id,task,what}=item;
    const app=await open(frame,{...item,lang:undefined,width:what||id==='touch'||id==='measure'?383:item.width});
    const {doc,win,el,screen,language,state,wait,log,issue,edit,run,file,source,value,pause,pane,choose,scale,view,meter}=app;
    if(what)return translated(app,item);
    const visibleAtStart=screen();
    if(id==='compiler-unavailable'){
        await wait('error');check(el('Run').disabled&&visible(el('PreviewOverlay')),'recovery');
        click(el('Reset'));check(el('Run').disabled&&state()==='error','recovery');return;
    }
    if(id==='reload'){
        await wait('error');await until(()=>!el('Run').disabled && meter.count===2,'recovery');
        check(issue().includes('did not respond'),'recovery');await run(tea);return;
    }
    if(id==='blank'){
        const next=await language('de',true);
        await until(()=>next.getElementById(idPrefix+'Status').dataset.state==='success');return;
    }
    if(id==='device'){
        await choose(390);await language('es');same(view.value,'390');check(screen()===visibleAtStart);return;
    }

    if(id==='languages'){
        const labels=[];
        for(const p of pages){
            const local=p.lang==='en'?app:await open(frame,{lang:p.lang});
            const {source,file,el}=local,first=source().getAttribute('aria-label');
            file('Styles');
            const second=source().getAttribute('aria-label');
            check(first.includes('App.jsx')&&second.includes('styles.css'),'translation');
            const status=el('StatusLabel').textContent;
            check(status.length>1,'translation');labels.push(status);
        }
        check(new Set(labels).size>=3,'translation');return;
    }
    if(id==='measure'){
        const jsx="import {useLayoutEffect} from 'react';export default function App(){useLayoutEffect(()=>console.log('Initial box',window.innerWidth,getComputedStyle(document.querySelector('article')).color),[]);return <article style={{color:'rgb(14, 28, 42)'}}>Morning</article>}";
        const expectBox=width=>until(()=>log().includes('Initial box '+width+' rgb(14, 28, 42)'),'css');
        check(el('AutoRun').checked && visible(el('CodePane'))&&!visible(el('PreviewPane')),'layout');
        await edit(jsx);
        await until(()=>state()==='success' && screen()!==visibleAtStart,'preview');
        check(!visible(screen())&&!visible(view),'layout');
        const first=screen();pane('Preview');await paint();
        check(screen()===first&&visible(first)&&first.clientWidth>0,'layout');
        await expectBox(first.clientWidth);
        const fresh=await open(frame,{width:383});
        await fresh.choose(1280);
        fresh.pause();await fresh.run(jsx.replace('Morning','Evening'));
        await until(()=>fresh.log().includes('Initial box 1280 rgb(14, 28, 42)'),'css');
        return;
    }
    if(id==='counter'){
        // Observe component state through normal console output in the isolated preview.
        const jsx="import {useEffect, useRef, useState} from 'react';export default function App(){const [n,setN]=useState(0);const b=useRef(null);useEffect(()=>{const timer=setTimeout(()=>b.current.click(),225);return ()=>clearTimeout(timer)},[]);useEffect(()=>{console.log('Coffee '+n)},[n]);return <button ref={b} onClick={()=>setN(1)}>Cup {n}</button>}";
        await run(jsx);await until(()=>log().includes('Coffee 1'),'preview');
        const first=screen();let reloaded=false;
        first.addEventListener('load',()=>{reloaded=true;});
        for(const code of ['de','ar']){
            await language(code);check(!reloaded&&screen()===first && log().includes('Coffee 1'),'active-language');
        }
        return;
    }
    if(id==='responsive'||id==='zoom'||id==='touch'){
        if(id==='zoom')doc.documentElement.style.fontSize='200%';
        const widths=id==='touch'?[383]:id==='zoom'?[1200,420]:[320,419,768,769,1010,1110,1440];
        for(const size of widths){
            practicalWidth(frame,size);await fits(app);
            const small=win.innerWidth<=768;
            check(small===visible(el('CodeTab')),'layout');
            if(small){
                pane('Code');check(visible(el('CodePane'))&&!visible(el('PreviewPane')),'layout');
                pane('Preview');check(visible(el('PreviewPane'))&&!visible(el('CodePane')),'layout');pane('Code');
            }
        }
        if(id==='touch'){
            for(const name of ['CodeTab','PreviewTab','Run','Reset']){
                const rect=el(name).getBoundingClientRect();check(rect.width>=44&&rect.height>=44,'bounds');
            }
            await run(tea);check(visible(el('PreviewPane')),'preview');
            const selector=el('Viewport').getBoundingClientRect();
            check(selector.height>=44&&selector.width>=44,'bounds');
            pane('Code');same(value(),tea);
        }
        return;
    }
    if(id==='arrows'){
        key(el('AppTab'),'ArrowRight');same(el('StylesTab').getAttribute('aria-selected'),'true','selection');
        click(el('ConsoleToggle'));check(visible(el('ConsolePanel')),'layout');
        key(el('ConsoleTab'),'Escape');check(!visible(el('ConsolePanel')),'layout');return;
    }
    if(id==='sizes'||id==='no-observer'){
        for(const n of [390,768,1280]){
            await choose(n);check(screen()===visibleAtStart&&scale()>0&&scale()<=1,'layout');
        }
        if(id==='no-observer'){
            practicalWidth(frame,413);await paint();pane('Preview');await paint();
            await until(()=>scale()<0.5,'layout');
        }
        set(view,'fit');await paint();check(scale()===1,'layout');return;
    }
    if(id==='one-to-one'||id==='open-wide'||task==='scale'){
        await choose(1280);
        await until(()=>scale()<1,'layout');
        if(id!=='open-wide'){
            click(el('ActualSize'));await until(()=>scale()===1,'layout');
            check(el('PreviewShell').scrollWidth>el('PreviewShell').clientWidth,'layout');
        }
        if(id!=='one-to-one'){
            click(el('ExpandPreview'));await paint();
            check(screen()===visibleAtStart && el('ExpandPreview').getAttribute('aria-pressed')==='true','preview');
            click(el('ExpandPreview'));await paint();
            check(screen()===visibleAtStart && el('ExpandPreview').getAttribute('aria-pressed')==='false','preview');
        }
        set(view,'fit');await paint();check(scale()===1,'layout');return;
    }
    pause();
    if(id==='restore'||id==='both-files'||id==='last-reset'){
        await pair(app);
        if(id==='last-reset'){
            file('App');await run(tea);click(el('Reset'));await wait('success');
            await run(tea.replace('Tea house','Tea garden'));click(el('Reset'));await wait('success');
            click(el('Undo'));await wait('success');file('App');check(value().includes('Tea garden'),'reset');return;
        }
        click(el('Reset'));await wait('success');check(visible(el('Undo')),'reset');
        if(id==='restore')await language('fr');
        click(el('Undo'));await wait('success');file('App');same(value(),sample,'reset');file('Styles');same(value(),style,'reset');
        check(log().includes('rgb(12, 34, 56)'),'css');return;
    }

    if(id==='simple-editor'||id==='shortcut'){
        check((source()===el('Fallback'))===(id==='simple-editor'),'initial');
        if(id==='simple-editor'){
            await run('export default <article>','error');
            click(el('Reset'));await wait('success');
            click(el('Undo'));await wait('error');check(source().value.includes('<article>'),'reset');
        }
        const current=screen(),next='console.log("New kettle");'+tea;
        await edit(next);key(source(),'Enter',true);await wait('success');
        same(value(),next);check(screen()!==current&&log().includes('New kettle'),'preview');return;
    }
    if(id==='single-worker'){
        await run(tea);await run(sample);check(meter.count===1,'events');return;
    }
    if(id==='stale'||id==='latest'){
        await edit(tea);click(el('Run'));
        await edit(sample);await wait('dirty');
        if(id==='stale'){
            await sleep(380);check(screen()===visibleAtStart&&state()==='dirty','preview');
        }
        await run();check(log().includes('Brew'),'preview');return;
    }
    if(id==='module'){
        for(const code of ["import icon from 'illustrations';"+tea,"import('./part');"+tea,'console.log(import.meta.url);'+tea]){
            await run(code,'error');check(+el('ProblemCount').textContent>0&&screen()===visibleAtStart,'preview');
        }
        await edit(tea);file('Styles');await run('main{background:url("./sample.png")}','error');
        check(+el('ProblemCount').textContent>0&&screen()===visibleAtStart,'preview');return;
    }
    if(id==='exports'){
        for(const src of [
            'export default class View extends React.Component{render(){return <b>Page</b>}}',
            'export function App(){return <b>A</b>}',
            'export default React.memo(()=> <b>Page</b>)',
            'export default React.forwardRef((p,ref)=> <b ref={ref}>Page</b>)',
            'export default React.lazy(async()=>({default:()=> <p>Page</p>}))'
        ])await run('import React from "react";'+src);
        return;
    }
    if(id==='international'){
        await run('console.log("Fuß 千 🌱");'+tea);check(log().includes('Fuß 千 🌱'),'preview');return;
    }
    if(id==='objects'){
        await run('const node={a:3};node.first=node;console.log("widget",47n,node);throw new Error("four");'+tea,'error');
        check(log().includes('widget')&&log().includes('47')&&issue().includes('four'),'events');return;
    }

    if(id==='many-lines'){
        await run('for(let n=0;n<180;n++)console.log("row",n);'+tea);
        const n=Number(el('ConsoleCount').textContent);
        check(n>1&&n<=120&&log().length<410000,'bounds');return;
    }
    if(id==='new-log'){
        await run('setInterval(()=>console.log("yesterday"),60);'+tea);
        await run('console.log("today");'+tea);await sleep(120);
        check(log().includes('today')&&!log().includes('yesterday'),'events');return;
    }
    if(id==='no-commit'){
        await run("import {lazy} from 'react';export default lazy(()=>new Promise(()=>{}))",'error');
        check(screen()===visibleAtStart&&issue().includes('did not become ready'),'recovery');return;
    }
    if(id==='last-preview'){
        await choose(1280);const width=scale();
        await run('export default function (){','error');
        check(screen()===visibleAtStart&&scale()===width&&width<1,'layout');return;
    }

    if(id==='later'||id==='retired'){
        // Trigger real promise rejections only after each expected frame commits.
        // The browser can pause longer than a short timer between two observations.
        const fall=token=>"window.addEventListener('message', event => { if (event.data === '"+token+"') Promise.reject(new Error('lost cup')); });"+tea;
        const reject=(frame,token)=>frame.contentWindow.postMessage(token,'*');
        if(id==='retired')await run(fall('first'));
        const previous=screen();
        await run(fall('second'));
        const active=screen();
        check(active&&active!==previous,'recovery');
        reject(active,'second');
        await wait('error');
        check(screen()===previous&&issue().includes('lost cup'),'recovery');
        if(id==='retired'){
            reject(previous,'first');
            await until(()=>!screen(),'recovery',4500);
            await run(tea);check(screen(),'recovery');
        }
        return;
    }
    if(task==='leaving'||task==='next'){
        // A timer can fire before the driver observes the first commit.
        // Trigger the navigation from the committed preview's own code.
        await run("window.addEventListener('message',e=>{if(e.data==='leave')location.assign('about:blank')});"+tea);
        const active=screen();
        check(active&&active!==visibleAtStart,'preview');
        const leave=()=>active.contentWindow.postMessage('leave','*');
        if(task==='leaving'){
            leave();
            await wait('error');
            check(screen()===visibleAtStart&&issue().includes('navigation is blocked'),'recovery');
        }else{
            // Verify the overlap, then let the actual lazy component finish.
            let pending;
            const staged=event=>{
                const other=doc.querySelector('.react-playground-preview-frame.is-staging');
                if(event.data==='waiting'&&other?.contentWindow===event.source)pending=other;
            };
            win.addEventListener('message',staged);
            try{
                await edit("import {lazy} from 'react';export default lazy(()=>new Promise(resolve=>{window.addEventListener('message',e=>{if(e.data==='land')resolve({default:()=>{console.log('Landing');return <main>Ok</main>}})});parent.postMessage('waiting','*')}))");
                await until(()=>!el('Run').disabled);
                click(el('Run'));
                await until(()=>pending,'preview');
                check(active===screen()&&pending!==active,'preview');
                leave();
                await until(()=>!screen()&&issue().includes('navigation is blocked'),'recovery');
                pending.contentWindow.postMessage('land','*');
                await wait('success');
                check(screen()===pending&&log().includes('Landing')&&el('ProblemCount').textContent==='0'&&!!el('Problems').querySelector('.react-playground-empty-log'),'recovery');
            }finally{win.removeEventListener('message',staged);}
        }
        return;
    }
    if(task==='private'){
        const restricted=["fetch('/local-only').catch(()=>{})","new XMLHttpRequest()","navigator.sendBeacon('/local-only','sample')"];
        const sampleCase=restricted[[1120,1296,1440].indexOf(item.width)];
        await run(sampleCase+';'+tea,'error');
        check(issue().includes('network requests are blocked')&&screen()===visibleAtStart,'events');return;
    }
    throw Error('controls');
}
