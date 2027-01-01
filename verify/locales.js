import {ok,until,shown,paint,checkTarget} from './controls.js';
import {first} from './entry.js';

export async function workspace(ui,id){
    const {doc,win,frame,get,choose,preview,button,keep}=ui;
    choose(first);await preview('Portland');
    const retain=keep(), source=get('tabCode'), paper=get('tabPaper');
    ok(shown(source)&&shown(paper),'layout');
    if(id==='keys'){
        source.focus();
        source.dispatchEvent(new win.KeyboardEvent('keydown',{key:'End',bubbles:true}));
        ok(doc.activeElement===paper,'events');
    } else paper.click();
    await paint();retain();
    ok(paper.getAttribute('aria-selected')==='true'&&!get('paperPane').inert&&get('codePane').inert,'layout');
    if(id==='locale'||id==='rtl'){
        const lang=id==='rtl'?'ar':'es';
        const choice=()=>doc.querySelector('button.language-option[data-lang="'+lang+'"]:enabled');
        await until(choice,'language-menu');choice().click();
        await until(()=>doc.documentElement.lang.toLowerCase()===lang,'language');
        await doc.fonts.ready;await paint();retain();
        ok(win.getComputedStyle(doc.documentElement).direction===(id==='rtl'?'rtl':'ltr')&&
           get('htmlPreview').title===paper.textContent.trim(),'language');
    }
    if(id==='phone'){
        for(const c of [button,source,paper,get('clearHtml')])checkTarget(c);
        ok(doc.documentElement.scrollWidth<=win.innerWidth+1,'bounds');
    }
    if(id==='narrow'){
        for(const w of [1100,353]){
            frame.width=w;
            await until(()=>win.innerWidth===w&&get('codePane').inert===(w<768),'bounds');
            await paint();retain();
            ok(!get('paperPane').inert&&shown(get('htmlPreview')),'layout');
        }
    }
    source.click();
    await paint();retain();
    ok(get('paperPane').inert&&!get('codePane').inert,'events');
}
