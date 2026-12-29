import {pages} from './plan.js';
import {check, visible, click, until, paint} from './controls.js';
import {waitForHold, loadState} from './navigation.js';

// Retain timing categories alone so a failed visit can be diagnosed without page data.
export let lastNavigation;

export async function start(frame, first, opts={}) {
    localStorage.removeItem('phcode-language');
    const page=pages.find(p=>p.lang===(opts.lang||'en'));
    const previous=frame.contentDocument;
    frame.width=opts.width||386;frame.height=830;
    frame.src=page.path+(opts.query||'');
    if(opts.early){
        await waitForHold(opts.slot||0,12000);
        try{
            await until(()=>frame.contentDocument!==previous && frame.contentDocument?.readyState==='interactive' &&
                frame.contentDocument.querySelector(first),'startup-timeout');
            await opts.early(frame.contentDocument);
        } finally{check((await fetch('/resume/'+(opts.slot||0))).status===204,'recovery');}
    }
    const ready=(doc,route)=>loadState(frame.contentDocument,doc,route,first)==='ready';
    const started=performance.now();
    let last=started;
    lastNavigation={state:'previous',ms:0,gap:0};
    await until(()=>{
        const now=performance.now();
        lastNavigation.gap=Math.max(lastNavigation.gap,Math.round(now-last));
        lastNavigation.ms=Math.round(now-started);
        lastNavigation.state=loadState(frame.contentDocument,previous,page.path,first);
        last=now;
        return lastNavigation.state==='ready';
    },'navigation');
    const doc=frame.contentDocument, win=doc.defaultView;
    const get=id=>doc.getElementById(id);
    const lang=()=>doc.documentElement.lang.toLowerCase();
    await until(()=>lang()===page.lang,'page-language');
    check(doc.querySelector('link[rel=canonical]').href==='https://phcode.dev'+page.path,'page-language');
    await doc.fonts.ready;
    await paint();
    async function language(to,leave=false){
        const menu=[...doc.querySelectorAll('.language-selector-btn')].find(visible);
        await until(()=>menu?.closest('.language-selector').querySelector('button[data-lang="'+to+'"]'),'language-menu');
        click(menu);
        click(doc.querySelector('.language-selector.open button[data-lang="'+to+'"]'));
        if(leave) {
            const next=pages.find(p=>p.lang===to);
            await until(()=>ready(doc,next.path) && frame.contentDocument.documentElement.lang.toLowerCase()===to,'navigation');
            return frame.contentDocument;
        }
        await until(()=>frame.contentDocument!==doc||lang()===to,'language');
        check(frame.contentDocument===doc,'active-language');
        await doc.fonts.ready;await paint();
        check(doc.documentElement.scrollWidth<=doc.documentElement.clientWidth+1,'overflow');
        return doc;
    }
    return {get,doc,win,language};
}
