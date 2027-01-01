import {open,early,tiles,bytes,uri} from './entry.js';
import {ok,until,shown,paint} from './controls.js';
import {layout} from './locales.js';

async function exercise(ui,item){
    const {way,kind,out}=item;
    const {type,supply,get,ready,source,ops,save}=ui;
    const ext=kind==='jpeg'?'jpg':kind, raw=tiles[kind], inline=uri(raw,kind);
    const binary=['file','drag'].includes(way);
    if(way==='paste'||way==='url')type(way==='url'?inline:raw,true);
    else if(binary)supply(bytes(raw),'layer.a.'+ext,way==='drag');
    else supply(inline,'layer.a.txt',way==='drop');
    await ready();
    ok(get('Format').textContent===kind.toUpperCase()&&shown(get('Stats')),'preview');
    if(binary)ok(source.value===raw,'selection');
    if(out==='plain')ok(ops.write(get('Copy'))===raw,'sync');
    else if(out==='inline')ok(ops.write(get('CopyUrl'))===inline,'sync');
    else if(binary)await save('layer.a_base64.txt',raw);
    else await save((way==='paste'||way==='url'?'image.':'layer.a.')+ext,bytes(raw));
}

const bare=tiles.png;
const invalid={
    'missing-encoding':['header','data:image/png,'+bare],
    padding:['base64',bare+'='],
    alphabet:['base64',bare.slice(0,20)+'?'+bare.slice(21)],
    bare:['base64',uri('')],
    mime:['mismatch',uri(bare,'jpeg')],
    vector:['header',uri('PHN2Zy8+','svg+xml')],
    address:['base64','https://example.invalid/do-not-fetch.png'],
    'file-kind':['type',bare,'one.svg'],
    'bad-pixels':['image',tiles.broken],
    bytes:['encoding',new Uint8Array([225,64]),'ab.txt'],
    'binary-limit':['size',()=>new Uint8Array(1048577),'full.png'],
    long:['size',()=>bare.padEnd(2097153),'words.b64'],
    wide:['dimensions',tiles.large],
    combined:['base64',bare.replace('+','-')]
};
const valid={
    trim:[bare.replace(/=+$/,''),bare],
    lines:[bare.match(/.{1,57}/g).join(' \n'),bare],
    mark:['\uFEFF'+uri(bare),bare],
    caps:['DATA:IMAGE/PNG;BASE64,'+bare,bare],
    short:[uri(tiles.jpeg,'jpg'),tiles.jpeg,'jpg'],
    frames:[tiles.dynamic,tiles.dynamic,'gif'],
    'clear-pixel':[uri(tiles.alpha),tiles.alpha],
    uri:[bare.replaceAll('+','-').replaceAll('/','_'),bare]
};

export async function run(frame,item) {
    const ui=await open(frame,item);
    if(item.slot!=null)return early(ui,item);
    const {get,doc,win,type,supply,loaded,save,verifyFile,ready,ops,source,image}=ui;
    const {id}=item;
    await loaded();
    if(item.way)return exercise(ui,item);
    if(['spanish','rtl','resize','phone','focus'].includes(id))return layout(ui,id);
    const fail=async reason=>{
        await until(()=>shown(get('Error')),'preview');
        ok(get('Error').textContent===get('Messages').querySelector('[data-label="'+reason+'"]').textContent,'labels');
    };
    if(invalid[id]){
        const [reason,problem,filename]=invalid[id];
        const body=typeof problem==='function'?problem():problem;
        if(filename)supply(body,filename);else type(body);
        await fail(reason);
        ok(get('Download').disabled&&get('CopyUrl').disabled&&!image(),'reset');
        type(bare);
        await ready();
        ok(get('Error').hidden,'reset');
        ok(win.performance.getEntriesByType('resource').every(r=>!r.name.includes('example.invalid')),'privacy');
        return;
    }
    if(valid[id]){
        const [value,data,ext='png']=valid[id];
        type(value);
        await ready();
        ok(ops.write(get('Copy'))===data,'sync');
        if(id==='clear-pixel'){
            const node=image(),canvas=doc.createElement('canvas');
            const ctx=canvas.getContext('2d');
            ctx.drawImage(node,0,0);
            const pixels=ctx.getImageData(0,0,3,1).data;
            ok(pixels[3]===0&&pixels[7]===255,'preview');
        }
        await save('image.'+ext,bytes(data));
        return;
    }
    if(id==='sample'){
        get('Example').click();
        await ready();
        ok(image().naturalWidth===480&&image().naturalHeight===320,'preview');
        const data=ops.write(get('Copy'));
        ok(source.value===data&&data.startsWith('iVBOR'),'sync');
        await save('image.png',bytes(data));
        return;
    }
    if(id==='panel'){
        supply(bare,'one.txt',true);
        await ready();
        await save('one.png',bytes(bare));
        get('Clear').click();
        ok(!source.value&&get('Download').disabled,'reset');
        supply(bare,'one.txt');
        await ready();
        await save('one.png',bytes(bare));
        return;
    }
    supply(bare);
    await ready();
    const verify=async(str,name)=>{
        await ready();
        ok(source.value===str,'selection');
        await save(name,bytes(str));
    };
    if(id==='wipe'||id==='saved-before-wipe'){
        const saved=id==='wipe'?null:ops.save(get('Download'));
        get('Clear').click();
        ok(!source.value&&!image()&&get('Name').hidden&&shown(get('Example')),'reset');
        for(const key of ['Download','Copy','CopyUrl','Clear'])ok(get(key).disabled,'reset');
        if(saved)await verifyFile(saved,'cloud.png',bytes(bare));
    }else if(id==='retry'||id==='reject'){
        supply('!!','unreadable.txt',true);
        await fail('base64');
        if(id==='retry'){
            supply(bare);
            await until(()=>get('Error').hidden);
        }
        ok(get('Name').textContent==='cloud.b64','labels');
        await verify(bare,'cloud.png');
    }else if(id==='newer'||id==='rename'){
        if(id==='newer')supply(tiles.jpeg,'replace.txt',true);
        else type(tiles.jpeg);
        await verify(tiles.jpeg,id==='newer'?'replace.jpg':'image.jpg');
        ok(get('Name').hidden===(id==='rename'),'labels');
    }else if(id.startsWith('late-')){
        if(id==='late-new'){
            ui.frame.width=320;
            await until(()=>win.innerWidth===320);
            doc.querySelector('.language-selector-btn').click();
            const option=()=>doc.querySelector('button[data-lang="ru"]');
            await until(option);
            option().click();
            await until(()=>doc.documentElement.lang==='ru','language');
            await doc.fonts.ready;
            await paint();
            for(const name of ['Copy','CopyUrl']){
                const node=get(name).querySelector('span').firstChild;
                const word=node.textContent.trim().split(/\s+/)[0];
                const range=doc.createRange();
                const index=node.textContent.indexOf(word);
                range.setStart(node,index);
                range.setEnd(node,index+word.length);
                const boxes=Array.from(range.getClientRects()).filter(r=>r.width>0);
                ok(boxes.length>0&&boxes.every(r=>Math.abs(r.top-boxes[0].top)<2),'bounds');
            }
        }
        const finish=supply(tiles.webp,'slow.b64',true,true);
        ok(get('Download').disabled,'sync');
        if(id==='late-new')supply(tiles.jpeg,'fast.txt',true);
        else if(id==='late-text')type(tiles.jpeg);
        else get('Clear').click();
        await finish();
        await paint();
        if(id==='late-empty')ok(!image()&&!source.value&&get('Download').disabled,'reset');
        else await verify(tiles.jpeg,id==='late-new'?'fast.jpg':'image.jpg');
        if(id==='late-new'){
            ok(doc.documentElement.lang==='ru'&&get('Name').textContent==='fast.txt','language');
        }
    }else if(id==='copy-blocked'){
        ops.write(get('CopyUrl'),true);
        const field=get('Manual');
        await until(()=>shown(field));
        ok(field.value.slice(field.selectionStart,field.selectionEnd)===uri(bare),'selection');
        await verify(bare,'cloud.png');
    }else if(id==='multiple'){
        const batch=new win.DataTransfer();
        for(const name of ['mint.txt','lime.txt'])batch.items.add(new win.File([tiles.jpeg],name));
        ok(!source.dispatchEvent(new win.DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:batch})),'selection');
        batch.items.clear();
        await fail('count');
        await verify(bare,'cloud.png');
    }else if(id==='mask'){
        for(const key of ['Name','Source','Stats','Manual','File','Photo'])ok(get(key).closest('[data-clarity-mask="true"]'),'privacy');
        await verify(bare,'cloud.png');
        const values=[doc.URL,doc.cookie,win.dataLayer,win.localStorage,win.sessionStorage,win.performance.getEntriesByType('resource').map(x=>x.name)];
        const encoded=JSON.stringify(values);
        ok(!encoded.includes('cloud.b64')&&!encoded.includes(bare.slice(45,78)),'privacy');
    }else if(id==='html'){
        const output=ops.write(get('CopyUrl'));
        ok(output===uri(bare),'sync');
        const check=async address=>{
            const element=new win.Image();
            element.src=address;
            try{await element.decode();}catch{return false;}
            return element.naturalWidth===96&&element.naturalHeight===64;
        };
        ok(await check(output)&&!await check(uri('AAAA')),'preview');
    }else throw Error('controls');
}
