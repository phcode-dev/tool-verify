import { ok, until, paint, shown, checkTarget } from './controls.js';

export async function activity(ui,id,first,second,check,example) {
    const {frame,win,get,view,choose,click,source,result,doc,save}=ui;
    const tab=get('ShowResult');
    if(id==='keys'||id==='phone'){
        for (const k of ['Example','ShowSource','ShowResult']) checkTarget(get(k));
        click('Example');
        await until(()=>result()&&!get('Copy').disabled);
        if(id==='keys'){
            get('ShowSource').focus();
            get('ShowSource').dispatchEvent(new win.KeyboardEvent('keydown',{key:'End',bubbles:true}));
            ok(doc.activeElement===tab,'events');
        } else click('ShowResult');
        ok(!get('ResultPane').hidden&&get('SourcePane').hidden&&tab.getAttribute('aria-selected')==='true','layout');
        for(const k of ['Download','Copy'])checkTarget(get(k));
        return example(await save('converted.json', result()));
    }
    choose(first,'board.1.xml');
    await until(()=>result()&&!get('Download').disabled);
    const text=result();
    check(text,false);
    view('Result');
    if(id==='another'){
        choose(second,'second.xml');
        await until(()=>result()&&result()!==text&&!get('Download').disabled);
        ok(source()===second&&!get('ResultPane').hidden,'sync');
        return check(await save('second.json',result()),true);
    }
    const retain=()=>ok(frame.contentDocument===doc&&get('SourceName').textContent==='board.1.xml'&&
        source()===first&&result()===text&&get('ResultName').textContent==='board.1.json','sync');
    if(id==='locale'){
        for(const lang of ['es','ar']){
            const choice=()=>doc.querySelector('button.language-option[data-lang="'+lang+'"]:enabled');
            await until(choice,'language-menu');
            choice().click();
            await until(()=>doc.documentElement.lang.toLowerCase()===lang,'language');
            await doc.fonts.ready;
            await paint();retain();
        }
    } else {
        for(const width of [1100,359]){
            frame.width=width;
            await until(()=>shown(tab)===(width===359),'layout');
            await paint();ok(!get('ResultPane').hidden,'layout');retain();
        }
    }
    check(await save('board.1.json',text),false);
}
