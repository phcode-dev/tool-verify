import {ok,until,shown,checkTarget,paint} from './controls.js';

const input='Type\tSize\nPage\t15';
const ref='| Type | Size |\n| --- | --- |\n| Page | 15 |\n';
const aligned=ref.replace('--- | ---','--- | ---:');

export async function activity(ui,id){
    const {doc,frame,win,get,click,change,choose,valid,result,source,write,save}=ui;
    if(id==='keys'||id==='phone'){
        if(id==='phone'){
            checkTarget(get('Example'));
            checkTarget(get('Separator'));
        }
        get('Example').focus();
        click('Example');
        ok(get('Preview').querySelectorAll('td').length===16,'preview');
        if(id==='keys') {
            ok(doc.activeElement===get('Clear'),'events');
            click('Clear');
            ok(doc.activeElement===get('Input')&&get('Download').disabled,'reset');
        }else{
            for(const part of ['Clear','Column','Align','CodeBtn','PreviewBtn','Copy','Download'])checkTarget(get(part));
            ok(doc.documentElement.scrollWidth<=win.innerWidth+1,'bounds');
            ok(write().includes('Billing'),'copy');
        }
        return;
    }
    change('Separator','tab');
    choose(input,'sample.tsv');
    await valid();
    ok(source()===input&&result()===ref,'preview');
    change('Column',1);
    ok(get('Name').textContent==='sample.tsv' && get('Column').value==='1' && result()===ref && source()===input,'selection');
    if(id==='move')return;
    change('Align','right');
    const intact=()=>{
        ok(source()===input&&get('Name').textContent==='sample.tsv'&&get('Separator').value==='tab'&&
            get('Column').value==='1'&&get('Align').value==='right'&&result()===aligned,'sync');
    };
    intact();
    ok(get('Preview').querySelector('td:last-child').style.textAlign==='right','preview');
    if(id==='position')return;
    click('CodeBtn');
    const codeVisible=()=>shown(get('Code')) && !shown(get('Preview')) &&
        get('CodeBtn').getAttribute('aria-pressed')==='true' && shown(get('Code').querySelector('.cm-content'));
    await until(codeVisible,'load-timeout');
    intact();
    if(id==='swap'){
        choose('A\tB\n3\t4','new.csv',true);
        await until(()=>get('Name').textContent==='new.csv');
        const next='| A | B |\n| --- | ---: |\n| 3 | 4 |\n';
        ok(get('Align').value==='right'&&get('Separator').value==='tab'&&codeVisible()&&result()===next,'selection');
        return save('new_table.md',next);
    }
    if(id==='keep'){
        choose(new Uint8Array([0xff,0xf7]),'no.csv');
        await until(()=>shown(get('Error')),'recovery');
        intact();
    }
    if(id==='translate'){
        for(const lang of ['es','ar']){
            const choice=()=>doc.querySelector('button.language-option[data-lang="'+lang+'"]:enabled');
            await until(choice,'language-menu');
            choice().click();
            await until(()=>doc.documentElement.lang.toLowerCase()===lang,'language');
            await doc.fonts.ready;
            await paint();
            ok(frame.contentDocument===doc&&codeVisible(),'layout');
            intact();
        }
    }
    if(id==='turn'){
        for (const width of [948,358]){
            frame.width=width;
            await until(()=>win.innerWidth===width,'layout');
            await paint();
            ok(codeVisible()&&doc.documentElement.scrollWidth<=width+1,'bounds');
            intact();
        }
    }
    if(id==='code'){
        click('PreviewBtn');
        ok(shown(get('Preview'))&&!shown(get('Code')),'preview');
        intact();
    }
    return save('sample_table.md',aligned);
}
