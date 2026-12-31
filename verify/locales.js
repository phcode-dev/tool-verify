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
        ok(result().includes('export interface RootElement')&&result().includes('due?:'),'preview');
        return save('types.ts',result());
    }
    const original='{"limit":"012"}';
    const text='export interface Root {\n    limit: string;\n}';
    choose(original,'local.menu.json');
    await until(()=>result()===text);
    view('Result');
    if(id==='another'){
        const lang=doc.documentElement.lang;
        choose('{"limit":0}','second.json');
        await until(()=>result()==='export interface Root {\n    limit: number;\n}');
        ok(doc.documentElement.lang===lang&&source()==='{"limit":0}'&&!get('ResultPane').hidden,'sync');
        return save('second.ts',result());
    }
    const check=()=>ok(frame.contentDocument===doc&&get('SourceName').textContent==='local.menu.json'&&
        source()===original&&result()===text&&get('ResultName').textContent==='local.menu.ts','sync');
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
    return save('local.menu.ts',text);
}
