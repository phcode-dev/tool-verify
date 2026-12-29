import {start} from './entry.js';
import {samples} from './locales.js';
import {check,same,visible,click,set,fire,until,paint} from './controls.js';

const unpack=key=>Uint8Array.from(atob(samples[key]),c=>c.charCodeAt(0));
const jpg='image/jpeg',png='image/png',webp='image/webp';
function picture(w,h){
    const board=document.createElement('canvas');
    board.width=w;board.height=h;
    const c=board.getContext('2d',{willReadFrequently:true});
    return {board,c};
}
async function render(blob) {
    const img=new Image(),src=URL.createObjectURL(blob);
    try{
        img.src=src;
        await img.decode();
        const w=img.naturalWidth,h=img.naturalHeight,{board,c}=picture(w,h);
        c.drawImage(img,0,0);
        return {w,h,board,p:c.getImageData(0,0,w,h).data};
    }finally{URL.revokeObjectURL(src);}
}
function bytes(board,type,q){
    return new Promise((done,reject)=>board.toBlob(b=>b?done(b):reject(Error('preview')),type,q));
}
async function fixture(key){
    if(key==='png'||key==='dimensions'){
        const {board,c}=key==='png'?picture(216,128):picture(16384,1);
        for(let x=0;x<6;x++){
            c.fillStyle='rgba('+x*32+',120,180,'+x/5+')';
            c.fillRect(36*x,0,36,128);
        }
        return bytes(board,png);
    }
    if(key==='jpg'){
        // A detailed pattern at high quality leaves room to shrink at every setting.
        const {board,c}=picture(240,164);
        const data=c.createImageData(board.width,board.height);
        for(let i=0;i<data.data.length;i+=4){
            const point=i/4,x=point%board.width,y=Math.floor(point/board.width);
            const v=24+((x*33+y*53+x*y)%157);
            data.data.set([v,v+21,v+52,255],i);
        }
        c.putImageData(data,0,0);
        return bytes(board,jpg,0.99);
    }
    if(key==='broken')return new Blob(['not a photograph'],{type:jpg});
    const type=['webp','twist','moving'].includes(key)?webp:jpg;
    return new Blob([unpack(key==='webp'?'web':key)],{type});
}
function compare(source,target,format){
    same([target.w,target.h],[source.w,source.h],'bounds');
    let gap=0;
    for(let i=0;i<source.p.length;i++){
        const diff=Math.abs(source.p[i]-target.p[i]);
        if(i%4===3||format===png)check(diff===0,'preview');
        else gap+=diff;
    }
    check(gap/(source.w*source.h*3)<16,'preview');
}
function deliver(win,el,blob,label,drop=false){
    const dt=new win.DataTransfer();
    dt.items.add(new win.File([blob],label,{type:blob.type}));
    if(drop){
        const evt=new win.Event('drop',{bubbles:true,cancelable:true});
        Object.defineProperty(evt,'dataTransfer',{value:dt});
        el('Bench').dispatchEvent(evt);check(evt.defaultPrevented,'controls');
    }else{
        el('Input').files=dt.files;
        fire(el('Input'),'change');
    }
}
import {waitForHold} from './navigation.js';

export async function run(frame,{id,format,via,setting}) {
    const early=id==='launch'?d=>{
        for(const key of ['Choose','Sample'])check(d.getElementById('compress'+key).disabled,'initial');
    }:undefined;
    const {doc,win,get,language}=await start(frame,'#compressChoose',{early,width:id==='narrow'?320:381});
    const el=k=>get('compress'+k),message=key=>!doc.querySelector('[data-message="'+key+'"]').hidden;
    const save=el('Save'),max=el('Max'),mode=el('Mode'),preview=el('Preview');
    const noDownload=()=>check(save.hidden&&!save.hasAttribute('href')&&!save.hasAttribute('download'),'reset');
    const show=async key=>{
        await until(()=>message(key)||visible(el('Error'))||!save.hidden,'action-timeout',20000);
        check(message(key),'preview');
        if(key!=='ready')noDownload();
    };
    async function collect(label,source,cap=Infinity){
        await show('ready');
        check(visible(save)&&save.download===label&&save.href===preview.src&&save.href.startsWith('blob:'),'labels');
        const response=await fetch(save.href);
        check(response.ok,'preview');
        const blob=await response.blob();
        check(blob.size>0&&blob.size<source.size&&blob.size<=cap&&blob.type===source.type,'bounds');
        same(el('Size').textContent,(blob.size/1000)+' KB','labels');
        same(el('Before').textContent,(source.size/1000)+' KB','labels');
        return blob;
    }
    const send=(blob,label='sail.jpg',drop=false)=>deliver(win,el,blob,label,drop);
    await until(()=>!el('Sample').disabled&&!el('Choose').disabled,'initial');
    if(id==='launch'){
        click(el('Sample'));await show('ready');
        const photo=await fetch(save.href).then(r=>r.blob());
        check(photo.type===jpg&&photo.size<=50000&&save.download==='garden_compressed.jpg','preview');
        check(max.value==='50'&&mode.checked&&!visible(el('Handoff')),'initial');
        send(await fixture('jpg'));await show('ready');
        check(!mode.checked&&el('Quality').value==='78','reset');return;
    }
    if(id==='retry'){
        const f=await fixture('png');
        send(f,'check.png');await waitForHold(1,10000);
        check((await fetch('/resume/1')).status===204,'recovery');
        await show('encode');same(el('Name').textContent,'check.png');
        click(el('Resume'));
        compare(await render(f),await render(await collect('check_compressed.png',f)),png);return;
    }
    if(format){
        const f=await fixture(format);
        send(f,'pond.map.'+format,via==='drop');
        await show('ready');
        check(visible(el('Quality'))===(format!=='png'),'controls');
        if(setting==='limit'){
            click(mode);set(max,'80');noDownload();
        }
        const dest=await collect('pond.map_compressed.'+format,f,setting==='limit'?80000:Infinity);
        compare(await render(f),await render(dest),f.type);
        click(el('Clear'));noDownload();
        check(visible(el('Sample'))&&!preview.hasAttribute('src'),'reset');return;
    }
    if(id==='motion'||id==='dimensions'||id==='broken'){
        const [key,status]=id==='motion'?['moving','animated']:id==='dimensions'?['dimensions','dimensions']:['broken','type'];
        send(await fixture(key));await show(status);
        send(await fixture('jpg'));await show('ready');return;
    }
    if(id==='no-gain'){
        send(await fixture('tiny'));await show('unchanged');return;
    }
    if(id==='turn'||id==='inks'||id==='translucency'||id==='portable'){
        const targets={turn:['turning','twist'],inks:['wide','print'],translucency:['png','webp'],portable:['webp']};
        if(id==='portable')delete win.HTMLCanvasElement.prototype.toBlob;
        for(const key of targets[id]){
            const original=await fixture(key);
            const ext=original.type===jpg?'jpg':original.type===webp?'webp':'png';
            send(original,'colors.'+ext);
            const b=await collect('colors_compressed.'+ext,original);
            const out=await render(b);
            if(id==='turn')same([out.w,out.h],[32,64],'bounds');
            if(id==='inks'){
                same([out.w,out.h],[64,32],'bounds');
                const dot=(x,ch)=>out.p[4*(16*64+x)+ch];
                check(dot(14,0)>dot(14,2)+90&&dot(46,2)>dot(46,0)+90,'preview');
                check(dot(14,1)<110&&dot(46,1)>64,'preview');
            }else if(id==='turn'){
                const red=4*(12*32+13),blue=4*(46*32+13);
                check(out.p[red]>out.p[red+2]+95&&out.p[blue+2]>out.p[blue]+95,'preview');
            }else compare(await render(original),out,original.type);
        }
        return;
    }
    const src=await fixture('jpg');
    if(id==='outdated'){
        click(el('Sample'));
        send(src);await collect('sail_compressed.jpg',src);
        await paint();
        check(el('Name').textContent==='sail.jpg'&&save.download==='sail_compressed.jpg','reset');
        return;
    }
    if(id==='main-thread'){
        delete win.Worker;
        const plain=await render(src);
        const native=await bytes(plain.board,jpg,0.78);
        send(src);
        await show(native.size<src.size?'ready':'unchanged');
        set(el('Quality'),'68');
        compare(plain,await render(await collect('sail_compressed.jpg',src)),jpg);
        send(await fixture('png'),'other.png');await show('unsupported');return;
    }
    const label='docknotes_compressed.jpg';
    send(src,'docknotes.jpg');
    const first=await collect(label,src);
    const prior=save.href;
    if(id==='project'){
        for(const k of ['Name','Input','Preview','Meta','Max','Before','Size','Savings','Save'])
            check(el(k).closest('[data-clarity-mask="true"]'),'controls');
        check(!el('Choose').closest('[data-clarity-mask]')&&!visible(el('Handoff')),'initial');
        save.addEventListener('click',evt=>evt.preventDefault(),{once:true});
        click(save);
        check(visible(el('Handoff'))&&el('Phoenix').href.endsWith('/downloads.html'),'events');
        check(!JSON.stringify(win.dataLayer||[]).includes('docknotes'),'events');
        click(el('Clear'));check(!visible(el('Handoff')),'reset');return;
    }
    if(id==='levels'){
        set(el('Quality'),'38');noDownload();
        const b=await collect(label,src);
        check(save.href!==prior&&b.size!==first.size,'sync');
        same(el('Name').textContent,'docknotes.jpg');
        same([preview.naturalWidth,preview.naturalHeight],[240,164]);return;
    }
    click(mode);
    if(id==='miss'||id==='bytes'){
        set(max,'1');noDownload();await show('over');check(visible(el('Resize')),'controls');
        for(const lim of ['0','1.1','50001','']){
            set(max,lim);await show('budget');noDownload();
        }
    }
    set(max,'60');noDownload();
    if(id==='interrupt'){
        click(el('Stop'));await show('stopped');
        click(el('Resume'));
    }
    const before=await collect(label,src,60000);
    if(id==='localize'){
        const url=save.href;
        for(const locale of ['es','ar']){
            await language(locale);
            same([mode.checked,max.value,save.href,preview.src,el('Name').textContent],
                [true,'60',url,url,'docknotes.jpg'],'active-language');
            const next=await collect(label,src,60000);
            same(Array.from(new Uint8Array(await next.arrayBuffer())),
                Array.from(new Uint8Array(await before.arrayBuffer())),'sync');
        }
    }
    if(id==='swap'||id==='narrow'){
        if(id==='narrow'){
            await paint();
            for(const k of ['Save','Max','Choose','Clear']){
                const box=el(k).getBoundingClientRect();
                check(visible(el(k))&&Math.min(box.height,box.width)>=44&&box.left>=-1&&box.right<=321,'bounds');
            }
            check(doc.documentElement.scrollWidth<=321,'overflow');
        }
        const other=await fixture('webp');send(other,'bay.webp');noDownload();
        await collect('bay_compressed.webp',other,60000);
        same([mode.checked,max.value,el('Name').textContent],[true,'60','bay.webp']);
        click(el('Clear'));noDownload();send(src);
        await collect('sail_compressed.jpg',src);
        same([mode.checked,max.value,el('Quality').value],[false,'100','78'],'reset');
    }
    check(['swap','narrow','localize','miss','bytes','interrupt'].includes(id));
    if(id==='bytes'){
        check(prior!==save.href);
        same(el('Name').textContent,'docknotes.jpg');
        same([preview.naturalWidth,preview.naturalHeight],[240,164]);
    }
}
