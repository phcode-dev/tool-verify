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
        ok(JSON.parse(result()).definitions.Root.properties.ports.items.type==='integer','preview');
        return save('config.schema.json',result());
    }
    const original='{"limit":12}';
    choose(original,'local.menu.json');
    await until(()=>result()&&!get('Download').disabled);
    const text=result();
    ok(JSON.parse(text).definitions.Root.properties.limit.type==='integer','preview');
    view('Result');
    if(id==='another'){
        const lang=doc.documentElement.lang;
        choose('false','second.json');
        await until(()=>result()&&result()!==text&&!get('Download').disabled);
        ok(JSON.parse(result()).type==='boolean','preview');
        ok(doc.documentElement.lang===lang&&source()==='false'&&!get('ResultPane').hidden,'sync');
        return save('second.schema.json',result());
    }
    const check=()=>ok(frame.contentDocument===doc&&get('SourceName').textContent==='local.menu.json'&&
        source()===original&&result()===text&&get('ResultName').textContent==='local.menu.schema.json','sync');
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
    return save('local.menu.schema.json',text);
}
