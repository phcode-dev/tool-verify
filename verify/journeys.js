import { until, requireThat as check } from './controls.js';
import { change } from './locales.js';

const paint='<div style="background:#2d61e3;width:100%;height:56px"></div>';
const blue=[14,14,45,97,227];
const empty=[8,118,0,0,0,0];
const outside='future-hall.png';
const flyer='<style>article{height:100%;background:#cf3927}@media(max-width:480px){article{background:#1a995d}}</style><article></article>';
const wide=[68,37,207,57,39], narrow=[68,37,26,153,93];

function embedded(doc) {
    const b=doc.createElement('canvas');
    b.width=b.height=24;
    const ctx=b.getContext('2d');
    ctx.fillStyle='#d1ef44';
    ctx.fillRect(0,0,24,24);
    return '<img alt="" width="24" height="24" src="'+b.toDataURL()+'">';
}

function blocked(doc) {
    const requested=doc.defaultView.performance.getEntriesByType('resource');
    check(!requested.some(e=>e.name.includes(outside)),'events');
}

async function grid(ui,item) {
    const {doc,frame,input,load,click,paste,png}=ui;
    frame.width=item.mobile?390:1320;
    await until(()=>Math.abs(doc.documentElement.clientWidth-Number(frame.width))<26,'layout');
    const filename='Sketch.HTM';
    const trial=item.mode==='starter';
    if (trial) {
        click('pngExample');
        await png('preview.png',720,240,[[40,22,18,69,60],[644,26,255,190,97],[3,3,0,0,0,0]]);
    }
    let content=trial?input.value:paint;
    let points=trial?[[40,22,18,69,60],[641,22,255,190,97]]:[blue,empty];
    if (item.ink!=='plain') {
        const picture=item.ink==='icon'?embedded(doc):'<img alt="" src="./'+outside+'">';
        content='<span style="display:block;position:absolute;z-index:1;left:211px;top:44px">'+picture+'</span>'+content;
        if (item.ink==='icon') points.push([219,52,209,239,68]);
    }
    if (item.mode==='open') load(content,filename);
    else if(!trial) paste(content);
    else if(item.ink!=='plain') {
        paste(content.slice(0,-input.value.length));
    }
    await until(()=>input.value===content,'events');
    await png(item.mode==='open'?'Sketch.png':'preview.png',720,240,points);
    if(item.ink==='ref'){
        check(!ui.note.classList.contains('tool-sr-live'),'preview');
        blocked(doc);
    }
}

async function help(doc) {
    const groups=[...doc.querySelectorAll('main .tool-guide-row')];
    check(groups.length===2,'controls');
    for(const group of groups){
        const toggle=group.querySelector('.tool-accordion-toggle');
        const others=groups.filter(g=>g!==group).flatMap(g=>[...g.querySelectorAll('details')]);
        const prior=others.map(el=>el.open), here=[...group.querySelectorAll('details')];
        check(toggle && here.length>=2,'controls');
        for(const el of here) {
            const open=el.open;
            el.querySelector('summary').click();
            await until(()=>el.open!==open,'controls');
            el.querySelector('summary').click();
            await until(()=>el.open===open,'controls');
        }
        for (let i=0;i<2;i++) {
            const want=!here.every(el=>el.open);
            toggle.click();
            await until(()=>here.every(el=>el.open===want),'controls');
            check(others.every((el,j)=>el.open===prior[j]),'controls');
        }
    }
}
export async function exercise(ui,item) {
    const {get,doc,input,name,save,click,load,paste,measure,ready,png,unavailable}=ui;
    if(item.mode) return grid(ui,item);
    if(item.id==='layout-trip') {
        click('pngExample');
        await png('preview.png',720,240,[[520,38,255,190,97],[36,36,18,69,60]]);
        click('pngPhone');
        await png('preview.png',360,240,[[42,211,255,190,97],[38,34,18,69,60]]);
        click('pngWide');
        await ready(720,240);
        await doc.fonts.ready;
        for(const [width,height] of [[320,660],[390,844]]){
            ui.frame.width=width;
            ui.frame.height=height;
            await until(()=>Math.abs(doc.documentElement.clientWidth-width)<26,'layout');
            await until(()=>ui.image.getBoundingClientRect().bottom-doc.querySelector('.png-panel').getBoundingClientRect().top<=height-82,'layout');
            check(doc.documentElement.scrollWidth<=doc.documentElement.clientWidth+1,'overflow');
        }
        check(doc.querySelector('.tools-cta a[href="https://web.phcode.dev/"]') &&
            [...doc.querySelectorAll('main .related-tools a')].some(el=>el.href===new URL('html-editor.html',doc.location.href).href),'labels');
        return;
    }
    if(item.id==='quick-save') {
        ui.frame.width=320;
        click('pngExample');
        await ready(720,240);
        save.scrollIntoView({block:'center'});
        const r=save.getBoundingClientRect();
        check(r.width>=43.9 && r.height>=43.9 && save.contains(doc.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2)),'bounds');
        return png('preview.png',720,240,[[520,38,255,190,97]]);
    }
    if(item.id==='help-groups') return help(doc);
    if (item.id==='shadow') {
        paste('<div style="height:50px;width:50px;background:#b34f1a;box-shadow:50px 50px #098652"></div>');
        await png('preview.png',720,240,[[42,42,179,79,26],[73,73,9,134,82],[63,6,0,0,0,0],[105,94,0,0,0,0]]);
        return;
    }
    if (item.id==='local-only') {
        const block='<link href="./'+outside+'" rel="stylesheet"><img src="./'+outside+'" alt="">';
        paste(paint+block+'<script>document.title="unexpected title"</script>');
        await png('preview.png',720,240,[blue]);
        check(doc.title!=='unexpected title' && ui.note.textContent.includes('Scripts') && ui.note.textContent.includes('resources'),'events');
        blocked(doc);
        return;
    }
    if (item.id==='shade') {
        paste('<section style="width:240px;height:126px;background:linear-gradient(#205d42 20%,#ffdc82 80%)"></section>');
        return png('preview.png',720,240,[[26,10,32,93,66,255,1],[99,117,255,220,130,255,1],[254,78,0,0,0,0],[5,180,0,0,0,0]]);
    }
    if (item.id==='empty-workspace') {
        load(paint,'bucket.html');
        await ready(720,240);
        click('pngClear');
        check(!input.value && !name.textContent && save.disabled && ui.image.hidden && !ui.image.hasAttribute('src') && !get('pngSize').textContent,'controls');
        return;
    }
    if (item.id==='solid') {
        paste(paint+embedded(doc));
        return png('preview.png',720,240,[blue,empty,[716,23,45,97,227],[8,66,209,239,68]]);
    }
    if (item.id==='clip') {
        paste(paint+'<div style="margin-top:240px;background:#000;height:34px"></div>');
        await png('preview.png',720,240,[blue,empty]);
        measure('Height',350);
        await png('preview.png',720,350,[blue,[30,305,0,0,0]]);
        click('pngClear'); measure('Height',240);
        return exercise(ui,{id:'frame-limits'});
    }
    if (item.id==='frame-limits'){
        load(paint);
        await ready(720,240);
        for(const val of ['','12','22.4','5000']){
            measure('Height',val);await unavailable();
        }
        measure('Width',4096);
        measure('Height',2049);
        await unavailable();
        measure('Width',16);measure('Height',16);
        return png('yard.png',16,16,[blue]);
    }
    if (item.id==='blank'){
        load(paint);await ready(720,240);
        load('<section style="display:none">maybe</section>');
        await until(()=>input.value.includes('maybe'));
        await unavailable();
        check(ui.note.textContent.includes('visible'),'labels');
        load('<b style="display:block;width:101px;background:#2d61e3;height:56px">');
        return png('yard.png',720,240,[blue]);
    }
    if(item.id==='document-order') {
        load(flyer,'left.html');
        load(paint,'right.htm');
        await png('right.png',720,240,[blue]);
        check(input.value===paint && name.textContent==='right.htm','selection');
        return;
    }
    if(item.id==='entry-width') {
        load(flyer);
        await ready(720,240);
        measure('Width',360);
        await png('yard.png',360,240,[narrow]);
        for (const val of ['','3','36','360']) {
            measure('Width',val);
            if(!val || val==='3') await unavailable();
            else await ready(Number(val),240);
        }
        return png('yard.png',360,240,[narrow]);
    }
    if (item.id==='invalid-pick') {
        load(paint);
        await ready(720,240);
        for (const [body,file] of [[new Uint8Array([255,128]),'miss.htm'],['test','odd.txt'],['   ','empty.html']]){
            load(body,file);await unavailable();
            check(input.value===paint && ui.note.textContent.includes('UTF-8'),'selection');
        }
        load(paint);
        return png('yard.png',720,240,[blue]);
    }
    if (item.id==='same-file'){
        load(paint);await png('yard.png',720,240,[blue]);
        ui.picker.dispatchEvent(new ui.win.Event('cancel',{bubbles:true}));
        check(input.value===paint && !save.disabled,'selection');
        load(flyer);await until(()=>input.value===flyer);
        await png('yard.png',720,240,[wide]);
        click('pngClear');
        check(!input.value && !name.textContent && save.disabled && ui.image.hidden,'controls');
        load(paint);
        return png('yard.png',720,240,[blue]);
    }
    if (item.id==='output-name'){
        load(paint,'sample.deck.HTM');
        await png('sample.deck.png',720,240,[blue]);
        paste('<div style="background:#1a995d;height:52px"></div>');
        await until(()=>input.value.endsWith(paint) && input.value.length>paint.length);
        return png('sample.deck.png',720,240,[[19,27,26,153,93],[19,71,45,97,227]]);
    }
    if (item.id==='switch-preset'|| item.id==='switch-language'){
        load(flyer,'market.htm');await ready(720,240);measure('Height',264);await png('market.png',720,264,[wide]);
        click('pngPhone');await png('market.png',360,264,[narrow]);
        if (item.id==='switch-language'){
            await change(ui,'de');await png('market.png',360,264,[narrow]);
            await change(ui,'en');await png('market.png',360,264,[narrow]);
        }
        check(input.value===flyer && name.textContent==='market.htm' && get('pngPhone').getAttribute('aria-pressed')==='true');
        click('pngWide');await png('market.png',720,264,[wide]);
        check(input.value===flyer && name.textContent==='market.htm' && get('pngWide').getAttribute('aria-pressed')==='true');
        return;
    }
    throw Error('missing');
}
