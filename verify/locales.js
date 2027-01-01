import {ok,until,shown,paint,checkTarget} from './controls.js';
import {tiles,bytes} from './entry.js';

export async function layout(ui,id) {
    const {frame,doc,win,source,get,supply,ready,save}=ui;
    if(id==='focus'||id==='phone'){
        get('Example').focus();
        get('Example').click();
        await ready();
        if(id==='focus')ok(doc.activeElement===get('Clear'),'selection');
        if(id==='phone'){
            await doc.fonts.ready;
            await paint();
            for(const node of get('Panel').querySelectorAll('button,.bi-open')){
                if(shown(node)){
                    checkTarget(node);
                    const rect=node.getBoundingClientRect();
                    ok(rect.left>=-1&&rect.right<=win.innerWidth+1,'bounds');
                }
            }
            ok(doc.documentElement.scrollWidth<=win.innerWidth+1,'bounds');
        }
        get('Clear').click();
        ok(doc.activeElement===source&&!source.value,'reset');
        return;
    }
    supply(tiles.png);
    await ready();
    const check=()=>{
        ok(source.value===tiles.png&&get('Name').textContent==='cloud.b64','selection');
        ok(shown(get('Photo').querySelector('img'))&&!get('Download').disabled,'preview');
    };
    if(id==='resize'){
        for(const width of [844,1100,320]){
            frame.width=width;
            await until(()=>win.innerWidth===width);
            await paint();
            check();
        }
    }else{
        const lang=id==='rtl'?'ar':'es';
        doc.querySelector('.language-selector-btn').click();
        const button=()=>doc.querySelector('button[data-lang="'+lang+'"]');
        await until(button);
        button().click();
        await until(()=>doc.documentElement.lang===lang,'language');
        await doc.fonts.ready;
        await paint();
        if(lang==='ar')ok(doc.documentElement.dir==='rtl'&&source.dir==='ltr','language');
    }
    check();
    await save('cloud.png',bytes(tiles.png));
}
