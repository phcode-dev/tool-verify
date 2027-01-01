import {open,bytes,images,expect} from './entry.js';
import {ok,until,shown,during,paint,checkTarget,pause} from './controls.js';
import {other} from './locales.js';

const near=(actual,expected,delta=0)=>ok(expected.every((v,i)=>Math.abs(actual[i]-v)<=delta),'preview');

function checkImage(image,region,disc=false,lossy=false,turned=false){
    const [left,top,w,h]=region;
    expect([image.w,image.h],[w,h],'preview');
    const points=[[0,0],[w-1,h-1],[0,h-1],[w-1,0],[w>>1,h>>1],[w>>2,h>>1],[3*w>>2,h>>1]];
    for(const [i,j] of points){
        const actual=image.at(i,j);
        if(disc&&(i===0||i===w-1)&&(j===0||j===h-1)){
            ok(!actual[3],'layer');
            continue;
        }
        const x=turned?95-(top+j):left+i,y=turned?left+i:top+j;
        ok(actual[3]===255,'layer');
        near(actual,[26+36*Math.floor(x/16),25+36*Math.floor(y/16),178],lossy?5:0);
    }
}

async function grid(ui,item){
    const {orientation,format,point,shape}=item;
    const kind=({jpg:'jpeg',png:'png',web:'webp'})[format];
    const ext=format==='jpg'?'jpg':kind;
    await ui.photo(images[orientation][kind],'tile.v5.'+ext);
    const [w,h]=orientation==='row'?[96,64]:[64,96];
    const [fw,fh]=shape==='long'?[48,27]:[32,32];
    const end=(n,k)=>point==='first'?0:point==='last'?n-k:Math.round((n-k)/2);
    const region=[end(w,fw),end(h,fh),fw,fh];
    ui.pick(({box:'square',long:'wide',disc:'circle'})[shape]);
    ui.type('width',fw);
    ui.type('x',region[0]);
    ui.type('y',region[1]);
    expect(ui.box(),region);
    ok(ui.css().includes('aspect-ratio: '+fw+' / '+fh+';'),'sync');
    checkImage(await ui.save('tile.v5_cropped.png'),region,shape==='disc',format==='jpg');
}


async function inspect(ui,id){
    const {win,get,click,pick,type,box,css,photo,choose,save,done,button}=ui;
    if(id==='kept'){
        const first=ui.doc;
        const started=new Promise(resolve=>win.addEventListener('languagechange',resolve,{once:true}));
        let selected;
        await during(1,async()=>{
            await photo();
            await ui.write(true);
            selected=String(win.getSelection());
            ok(selected.length && selected===css(),'selection');
        });
        await started;
        await paint();
        ok(first===ui.doc && selected===css() && String(win.getSelection())===selected,'selection');
        ok(get('Feedback').textContent===get('MsgBlocked').textContent,'labels');
        return;
    }
    if(id==='loading'){
        await during(0,async()=>{
            ok(get('Open').disabled&&get('Example').disabled&&get('Download').disabled&&button('circle').matches(':disabled'),'initial');
            choose(bytes(images.row.png));
            ok(get('Source').files.length===1,'selection');
        });
        await until(()=>!button('circle').matches(':disabled'));
        pick('circle');
        await ui.ready();
        checkImage(await save(),[16,0,64,64],true);
        return;
    }
    if(['motion','other','damage','blank','scale'].includes(id)){
        const huge=bytes(images.col.png);
        const view=new DataView(huge.buffer);
        view.setUint32(16,4096);
        view.setUint32(20,3000);
        const [data,reason]=({
            motion:[bytes(images.motion),'Animated'],other:[new Uint8Array(16),'Type'],
            damage:[bytes(images.pin).slice(0,18),'Decode'],blank:[new Uint8Array(),'Type'],
            scale:[huge,'Dimensions']
        })[id];
        choose(data);
        await done();
        ok(shown(get('Error'))&&get('Error').textContent===get('Msg'+reason).textContent,'recovery');
        ok(!css()&&get('Download').disabled&&get('Copy').disabled,'reset');
        return;
    }
    if(id==='pin'){
        await photo(images.pin);
        ok(button('wide').disabled&&button('portrait').disabled,'controls');
        expect(box(),[0,0,1,1]);
        checkImage(await save(),box());
        return;
    }
    if(id==='turn'){
        await photo(images.turn,'city.jpg');
        expect(get('Info').textContent,'64 × 96 px');
        expect(box(),[0,16,64,64]);
        checkImage(await save('city_cropped.png'),box(),false,true,true);
        return;
    }
    if(id==='profile'){
        await photo(images.profile,'colors.jpg');
        const img=await save('colors_cropped.png');
        expect([img.w,img.h],[32,32]);
        near(img.at(16,16),[...images.reference,255],4);
        return;
    }
    if(id==='stem'){
        await photo(images.row.png,'\u202Econ.png');
        checkImage(await save('_con_cropped.png'),box());
        return;
    }
    if(id==='sample'){
        click('Example');
        await done();
        await inspectPreview(ui);
        const example=await save('example_cropped.png');
        expect([example.w,example.h],[300,300]);
    }
    await photo(images.row.png,'tiles.png',id==='sample');
    expect(box(),[16,0,64,64]);
    const locked=()=>ok(get('Download').disabled && get('Copy').disabled && !css() && shown(get('Error')),'controls');
    if(id==='sample')return checkImage(await save(),box());
    if(id==='slider'){
        pick('wide');
        expect([get('Steps').max,get('Steps').value],['6','6']);
        type('Steps',5);
        expect(box(),[8,10,80,45]);
        ok(get('Steps').getAttribute('aria-valuetext')==='80 × 45 px','labels');
        return checkImage(await save(),box());
    }
    if(id==='large'||id==='edit'){
        type('width',id==='large'?128:'');
        locked();
        if(id==='large'){
            pick('free');
            type('width',97);
            locked();
        }
        pick('portrait');
        expect(box(),[24,2,48,60]);
        return checkImage(await save(),box());
    }
    if(id==='write'){
        type('width','3');
        type('width','32');
        const typed=box();
        click('Center');
        type('width',64);
        type('width',32,'insertFromPaste');
        expect(typed,[32,16,32,32]);
        expect(box(),typed);
        return checkImage(await save(),box());
    }

    if(id==='circle'||id==='round'){
        pick('circle');
        if(id==='round') {
            type('x',4);
            type('height',32);
            expect(box(),[20,16,32,32]);
            ok(button('circle').getAttribute('aria-pressed')==='true','sync');
        }
        ok(css().includes('border-radius: 50%;'),'layer');
        checkImage(await save(),box(),true);
        pick('square');
        ok(!css().includes('border-radius'),'layer');
        return checkImage(await save(),box());
    }
    if(id==='again'||id==='edge'){
        type('x',id==='edge'?0:6);
        const point=box();
        pick('wide');
        expect(box(),[0,5,96,54]);
        pick('square');
        expect(box(),point);
        return checkImage(await save(),box());
    }
    type('width',32);
    if(id==='arrows'){
        const canvas=get('Image');
        canvas.focus();
        for(const [key,shiftKey] of [['ArrowLeft',false],['ArrowDown',true]]){
            const event=new win.KeyboardEvent('keydown',{key,shiftKey,bubbles:true,cancelable:true});
            ok(!canvas.dispatchEvent(event),'events');
        }
        expect(box(),[31,26,32,32]);
        return checkImage(await save(),box());
    }
    type('x',8);
    const pinned=css();
    expect(box(),[8,16,32,32]);
    if(id==='css'){
        checkImage(await save(),box());
        expect(await ui.write(),pinned);
        return;
    }
    if(id==='restore'){
        pick('portrait');
        type('height',50);
        pick('square');
        expect(box(),[8,16,32,32]);
        expect(css(),pinned);
        return checkImage(await save(),box());
    }
    if(id==='twice'){
        checkImage(await save(),box());
        type('x',63);
        return checkImage(await save(),[63,16,32,32]);
    }
    throw Error('browser');
}


let current;
export async function run(frame,item){
    if (item.id === 'path-equivalence') {
        current=undefined;
        for(const dropped of [false, true]) {
            const view=await open(frame);
            await view.ready();
            await view.photo(images.row.png,'port.png',dropped);
            expect(view.box(),[16,0,64,64]);
            checkImage(await view.save('port_cropped.png'),[16,0,64,64]);
        }
        return;
    }
    if (item.id === 'other-keys') {
        current=undefined;
        const view=await open(frame);
        await view.ready();
        await view.photo();
        view.pick('free');
        view.type('width','۴۸');
        view.type('height','٣٢');
        view.type('x','१२');
        view.type('y','൮');
        checkImage(await view.save(),[12,8,48,32]);
        view.type('height','۳٫۲');
        ok(view.get('Download').disabled,'recovery');
        view.type('height','３２');
        checkImage(await view.save(),[12,8,48,32]);
        return;
    }
    const {id}=item;
    const state=['interrupt','newer','drag','release','read','save','outdated','local','optional','personal','project',
        'responsive','switch','screen','discard','selection'].includes(id);
    const isolated=['kept','loading','switch','screen','drag','release','selection','read','save','outdated','local','optional','personal','project'].includes(id);
    let ui=!isolated&&current;
    current=undefined;
    if(!ui){
        ui=await open(frame,['drag','release','switch','loading'].includes(id));
        if(id!=='loading')await ui.ready();
    }else{
        ok(ui.doc===frame.contentDocument,'navigation');
        ui.clear();
    }
    if(!isolated)current=ui;
    if(item.format)return grid(ui,item);
    if(state)return other(ui,id,checkImage);
    return inspect(ui,id);
}

async function inspectPreview({win,doc,frame,get}) {
    const initialWidth=frame.width,initialHeight=frame.height;
    const snippet=get('Snippet'), tools=doc.querySelector('.crop-toolbar');
    const luminance=style=>{
        const rgb=style.match(/[\d.]+/g).slice(0,3).map(Number).map(value=>{
            const n=value/255;
            return n<=0.04045?n/12.92:((n+0.055)/1.055)**2.4;
        });
        return 0.2126*rgb[0]+0.7152*rgb[1]+0.0722*rgb[2];
    };
    snippet.querySelector('summary').click();
    await paint();
    const blocks=snippet.querySelectorAll('pre code');
    ok(blocks.length===2&&[...blocks].every(shown),'preview');
    for(const code of blocks){
        const ink=luminance(win.getComputedStyle(code).color);
        const paper=luminance(win.getComputedStyle(code.closest('pre')).backgroundColor);
        ok(code.textContent.trim()&&(Math.max(ink,paper)+.05)/(Math.min(ink,paper)+.05)>=4.5,'preview');
    }
    snippet.querySelector('summary').click();
    await doc.fonts.ready;
    const sizes=[];
    for(const width of [320,1280,1840]){
        frame.width=width;
        frame.height=930;
        win.scrollTo({top:0,behavior:'instant'});
        await paint();
        const rows=new Map();
        for(const choice of doc.querySelectorAll('.crop-shapes button')){
            checkTarget(choice);
            const y=Math.round(choice.getBoundingClientRect().top);
            rows.set(y,(rows.get(y)||0)+1);
        }
        ok(rows.size===2&&Math.min(...rows.values())===2,'layout');
        sizes.push(doc.querySelector('.cropper').getBoundingClientRect().width);
        win.scrollBy({top:tools.getBoundingClientRect().top-12,behavior:'instant'});
        await paint();
        await until(()=>[...tools.querySelectorAll('button')].filter(shown).every(button=>{
            const r=button.getBoundingClientRect();
            return button.contains(doc.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
        }),'bounds');
    }
    ok(sizes[2]>sizes[1]&&sizes[1]>sizes[0],'layout');
    frame.width=initialWidth;frame.height=initialHeight;
    win.scrollTo({top:0,behavior:'instant'});
    await paint();
}
