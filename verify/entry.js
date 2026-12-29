import {requireThat} from './controls.js';
import {pages, slug} from './plan.js';
import {waitForHold} from './navigation.js';

export async function until(test, code='action-timeout') {
    const end=Date.now()+17300;
    while(!await test()) {
        requireThat(Date.now()<end,code);
        await new Promise(resolve=>setTimeout(resolve,40));
    }
}
export async function release(slot) {
    requireThat((await fetch('/resume/'+slot)).status===204,'recovery');
}
export const held = slot=>waitForHold(slot,12500);
export const layout = () => new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
export const visible = el => !!(el && el.getClientRects().length && el.getBoundingClientRect().height);
export const equal = (actual,expected,code='preview') => requireThat(JSON.stringify(actual)===JSON.stringify(expected),code);

export async function start(frame, options={}) {
    localStorage.removeItem('phcode-language');
    const target=options.target || pages[0], old=frame.contentDocument;
    frame.width=options.width || 390;
    frame.height=840;
    frame.src=target.path;
    const prefix='imageColor';
    await until(()=>{
        const doc=frame.contentDocument;
        return doc && doc!==old && doc.location.pathname===target.path &&
            doc.getElementById(prefix+'ChooseBtn') && doc.querySelector('footer');
    },'navigation');
    const doc=frame.contentDocument, win=doc.defaultView;
    const get=key=>doc.getElementById(prefix+key);
    const click=node=>{
        const el=typeof node==='string'?get(node):node;
        requireThat(visible(el) && !el.disabled,'controls');
        el.click();
    };
    function select(files,mode) {
        const transfer=new win.DataTransfer();
        for (const [name,blob] of files) {
            transfer.items.add(new win.File([blob],name,{type:blob.type}));
        }
        if(mode==='paste'){
            const event=new win.Event('paste',{bubbles:true,cancelable:true});
            Object.defineProperty(event,'clipboardData',{value:transfer});
            win.dispatchEvent(event);
            requireThat(event.defaultPrevented,'selection');
        }else if(mode==='drop'){
            const event=new win.Event('drop',{bubbles:true,cancelable:true});
            Object.defineProperty(event,'dataTransfer',{value:transfer});
            get('Panel').dispatchEvent(event);
            requireThat(event.defaultPrevented,'selection');
        }else{
            const input=get('FileInput');
            requireThat(!input.disabled,'selection');
            input.files=transfer.files;
            input.dispatchEvent(new win.Event('change',{bubbles:true}));
        }
    }
    function set(key,value) {
        const input=get(key);
        requireThat(visible(input) && !input.disabled,'controls');
        input.value=value;
        input.dispatchEvent(new win.Event('input',{bubbles:true}));
    }
    async function language(code){
        const menu=[...doc.querySelectorAll('.language-selector-btn')].find(visible);
        await until(()=>menu.closest('.language-selector').querySelector('button[data-lang="'+code+'"]'),'language-menu');
        click(menu);
        const option=doc.querySelector('.language-selector.open [data-lang="'+code+'"]');
        click(option);
        await until(()=>doc.documentElement.lang.toLowerCase()===code,'language');
        await doc.fonts.ready;
        await layout();
        requireThat(frame.contentDocument===doc,'active-language');
    }
    const ready=()=>until(()=>get('Panel').getAttribute('aria-busy')==='false');
    async function output(key) {
        let url,name;
        // Detached download links never bubble through the document.
        const proto=win.HTMLAnchorElement.prototype;
        const native=proto.click;
        proto.click=function(){
            if(!this.download)return native.call(this);
            url=this.href;
            name=this.download;
        };
        try{
            click(key);
            requireThat(url && url.startsWith('blob:'),'preview');
        }finally{proto.click=native;}
        const response=await fetch(url);
        requireThat(response.ok,'preview');
        return {bytes:new Uint8Array(await response.arrayBuffer()),name};
    }
    const app={frame,doc,win,get,click,select,set,language,ready,output};
    if(options.early)await options.early(app);
    await until(()=>doc.readyState==='complete' && !get('ChooseBtn').disabled,'load-timeout');
    requireThat(doc.documentElement.lang.toLowerCase()===target.lang &&
        doc.querySelector('link[rel="canonical"]').href==='https://phcode.dev'+(target.canonical||target.path),'page-language');
    return app;
}
