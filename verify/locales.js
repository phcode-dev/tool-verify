import { ok, until, paint, shown, checkTarget } from './controls.js';

export async function activity(ui,id) {
    const {frame,win,get,view,choose,click,source,result,doc,save}=ui;
    const tab=get('ShowResult');
    if(id==='keys'||id==='phone'){
        for(const k of ['Example','ShowSource','ShowResult'])checkTarget(get(k));
        click('Example');
        await until(()=>result()&&!get('Copy').disabled);
        if(id==='keys'){
            get('ShowSource').focus();
            get('ShowSource').dispatchEvent(new win.KeyboardEvent('keydown',{key:'End',bubbles:true}));
            ok(doc.activeElement===tab,'events');
        }else click('ShowResult');
        ok(!get('ResultPane').hidden && get('SourcePane').hidden && tab.getAttribute('aria-selected')==='true','layout');
        for(const k of ['Download','Copy'])checkTarget(get(k));
        ok(result().includes('9007199254740993')&&JSON.parse(result()).port===4100,'preview');
        return save('converted.json',result());
    }
    const original='limit: 12';
    const text=JSON.stringify({limit:12},null,2);
    choose(original,'local.menu.yaml');
    await until(()=>result()===text);
    view('Result');
    if(id==='another'){
        const lang=doc.documentElement.lang;
        choose('false','second.yml');
        await until(()=>result()==='false');
        ok(doc.documentElement.lang===lang&&source()==='false'&&!get('ResultPane').hidden,'sync');
        return save('second.json','false');
    }
    const check=()=>ok(frame.contentDocument===doc&&get('SourceName').textContent==='local.menu.yaml'&&
        source()===original&&result()===text&&get('ResultName').textContent==='local.menu.json','sync');
    if(id==='locale'){
        for(const lang of ['es','ar']){
            const choice=()=>doc.querySelector('button.language-option[data-lang="'+lang+'"]:enabled');
            await until(choice,'language-menu');
            choice().click();
            await until(()=>doc.documentElement.lang.toLowerCase()===lang,'language');
            await doc.fonts.ready;
            await paint();
            check();
        }
    }else{
        for(const width of [1100,359]){
            frame.width=width;
            await until(()=>shown(tab)===(width===359),'layout');
            await paint();
            ok(!get('ResultPane').hidden,'layout');
            check();
        }
    }
    return save('local.menu.json',text);
}
