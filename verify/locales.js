import {ok,until,checkTarget,paint,shown} from './controls.js';
import {equal,cells} from './entry.js';

export async function activity(ui,id){
    const {win,frame,get,doc,source,edit,choose,click,wait}=ui;
    if(id==='keyboard'){
        ok(shown(get('Example'))&&!get('Example').disabled);
        get('Example').focus();
        click('Example');
        await wait();
        ok(get('Example').hidden&&!get('Clear').hidden);
        ok(doc.activeElement===get('Clear'),'selection');
        click('Clear');
        ok(!source.value&&doc.activeElement===edit(),'selection');
        return;
    }
    const data='[{"band":"sky","time":"8"},{"band":"fog","day":"Sat"}]';
    const view=[['band','time','day'],['sky','8',''],['fog','','Sat']];
    choose(data,'shows.json');
    equal(await wait(),view);
    const audit=()=>{
        ok(doc.documentElement.scrollWidth<=win.innerWidth+1,'layout');
        ok(source.value===data&&get('Name').textContent==='shows.json','selection');
        for(const part of ['Clear','PreviewBtn','CodeBtn','Copy','Download'])checkTarget(get(part));
        equal(cells(get('Preview')),view);
    };
    await doc.fonts.ready;
    audit();
    click('CodeBtn');
    await until(()=>shown(get('Code').querySelector('.cm-content')));
    const code=get('Fallback').value;
    ok(code.includes('>Sat<')&&code.includes('>8<'),'preview');
    if(id==='rotation'){
        for(const width of [920,320]){
            frame.width=width;
            await until(()=>win.innerWidth===width);
            await paint();
            audit();
        }
    }else if(id==='language'){
        doc.querySelector('.language-selector-btn').click();
        await until(()=>doc.querySelector('button[data-lang="ar"]'));
        doc.querySelector('button[data-lang="ar"]').click();
        await until(()=>doc.documentElement.lang==='ar'&&doc.documentElement.dir==='rtl','language');
        await doc.fonts.ready;
        await paint();
    }
    ok(get('CodeBtn').getAttribute('aria-pressed')==='true'&&get('Fallback').value===code,'sync');
    audit();
    if(id==='phone'){
        for(const el of doc.querySelectorAll('.tool-workspace button')){
            if(shown(el))checkTarget(el);
        }
    }
    click('PreviewBtn');
    ok(shown(get('Preview'))&&get('Code').hidden,'preview');
    equal(await wait(),view);
}
