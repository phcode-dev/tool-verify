import { ok, until, paint, shown, checkTarget } from './controls.js';

export async function activity(ui,id) {
    const { frame,win,get,view,choose,click,source,result,doc,save }=ui;
    const tab=get('ShowResult');
    if (id==='keys'||id==='phone') {
        if (id==='phone') for(const k of ['Example','ShowSource','ShowResult']) checkTarget(get(k));
        click('Example');
        if (id==='keys') {
            get('ShowSource').focus();
            get('ShowSource').dispatchEvent(new win.KeyboardEvent('keydown',{key:'End',bubbles:true}));
            ok(doc.activeElement===tab,'events');
        } else click('ShowResult');
        ok(!get('ResultPane').hidden && get('SourcePane').hidden && tab.getAttribute('aria-selected')==='true','layout');
        if(id==='phone') for(const k of ['Download','Copy'])checkTarget(get(k));
        return save('unescaped.txt',JSON.parse(source()));
    }
    const text='Light\\nBlue';
    click('Encode');
    choose(text,'blue.txt');
    const quoted=JSON.stringify(text);
    await until(()=>result()===quoted);
    view('Result');
    if (id==='another') {
        choose('Blue','next.txt');
        await until(()=>result()==='"Blue"');
        ok(get('Encode').checked && !get('ResultPane').hidden && get('ShowResult').getAttribute('aria-selected')==='true','sync');
        return save('next_escaped.json','"Blue"');
    }
    if(id==='locale'){
        for(const lang of ['es','ar']) {
            const choice=()=>doc.querySelector('button.language-option[data-lang="'+lang+'"]:enabled');
            await until(choice,'language-menu');
            choice().click();
            await until(()=>doc.documentElement.lang.toLowerCase()===lang,'language');
            await doc.fonts.ready;
            await paint();
            ok(frame.contentDocument===doc && get('ResultName').textContent==='blue_escaped.json' && source()===text && result()===quoted && get('Encode').checked,'sync');
        }
    } else {
        for(const width of [1100,359]){
            frame.width=width;
            await until(()=>shown(tab)===(width===359),'layout');
            await paint();
            ok(!get('ResultPane').hidden && source()===text && result()===quoted && get('Encode').checked,'sync');
        }
    }
    return save('blue_escaped.json',quoted);
}
