import {ensure, waitFor, inspect, download, entries, equal} from './controls.js';
import {change,translated} from './locales.js';
import {pattern,drawing} from './entry.js';

export async function readyPicture(ui) {
    await ui.attach([await drawing()]);
    ui.size(44,32,true);
    const data=await ui.save();
    await inspect(data,44,32);
    return data;
}
export async function exercise(ui,item) {
    const {doc,win,control:c,list,idle,attach,size,save,clear,set}=ui;
    const link=c('Download');
    if(item.kind) {
        const input=pattern(item.kind);
        await attach([input],1,item.via);
        size(24,24,item.frame==='square');
        const bytes=await save();
        ensure(link.download===input.name,'selection');
        const code=new TextDecoder('latin1').decode(bytes.slice(0,12));
        ensure(item.kind==='jpg'?bytes[0]===255 && bytes[1]===216:item.kind==='webp'?code.endsWith('WEBP'):code.includes('PNG'),'preview');
        return inspect(bytes,item.frame==='square'?24:16,24);
    }
    if(item.page) {
        await attach([await drawing('circle.png',150,90)]);
        size(100);
        return inspect(await save(),100,60);
    }
    switch(item.id) {
        case 'waiting-for-photo': {
            c('Example').click();
            await waitFor(async()=>(await fetch('/waiting/0')).ok,'startup-timeout');
            try {
                ensure(!idle() && !list().length,'initial');
                await change(ui,'es');
            } finally { ensure((await fetch('/resume/0')).ok,'events'); }
            await waitFor(()=>idle() && list().length===2,'selection');
            ensure(c('Width').value==='240' && entries(await save()).size===2,'recovery');
            break;
        }
        case 'relabel': {
            const bytes=await readyPicture(ui);
            const image=list()[0].querySelector('img').src;
            for(const code of ['fr','ar']) {
                await translated(ui,code,bytes);
                ensure(list()[0].querySelector('img').src===image,'preview');
            }
            await clear();
            doc.querySelector('.language-option[data-lang="de"]').click();
            await waitFor(()=>ui.frame.contentDocument?.location.pathname==='/tools/de/image-resizer.html' &&
                ui.frame.contentDocument?.getElementById('resizeDownload')?.hidden,'navigation');
            break;
        }
        case 'two-outputs': {
            await attach([await drawing('water.png',900,600)]);
            for(const n of [500,600]) for(const crop of [false,true]) {
                size(n,n,crop);
                await inspect(await save(),n,crop?n:Math.round(2*n/3));
            }
            await clear();
            await attach([await drawing('pine.png',120,70)]);
            size(240);
            await inspect(await save(),120,70);
            size(240,140,true);
            await inspect(await save(),240,140);
            break;
        }
        case 'alpha': {
            await attach([pattern('motion','motion.webp'),pattern('clear','air.webp')],1);
            ensure(c('Errors').textContent.includes('motion.webp'),'recovery');
            size(30);
            const data=await save();
            const read=await inspect(data,30,20);
            ensure(new TextDecoder().decode(data.slice(8,12))==='WEBP' && link.download==='air.webp' &&
                read(25,10)[3]===0 && read(4,10)[3]===255,'preview');
            break;
        }
        case 'payload': {
            await attach([await drawing('one.png',172,88),await drawing('two.png',172,88,false)]);
            size(86);
            const pair=entries(await save());
            for (const data of pair.values()) await inspect(data,86,44);
            ensure(pair.get('one.png').length!==pair.get('two.png').length);
            break;
        }
        case 'bundle': {
            await attach([await drawing('fern.png',96,56),await drawing('FERN.png',56,96)]);
            size(48,48);
            const data=entries(await save());
            ensure(link.download==='resized-images.zip' && data.size===2,'selection');
            for (const [i,key] of ['fern.png','FERN (2).png'].entries()) {
                const a=list()[i].querySelector('a');
                equal(data.get(key),await download(a));
                const read=await inspect(data.get(key),i?28:48,i?48:28);
                ensure(read(1,12)[0]>210 && read(18,1)[1]>210 && read(i?14:24,i?24:14)[3]===0,'preview');
            }
            break;
        }
        case 'crop': {
            await attach([await drawing('sky.png',128,56)]);
            const before=list()[0].querySelector('img').src;
            set('Width',56);
            doc.querySelector('input[value="crop"]').click();
            ensure(c('Height').value==='56' && list()[0].querySelector('img').src===before &&
                list()[0].querySelector('bdi').textContent==='sky.png','selection');
            const sample=await inspect(await save(),56,56);
            ensure(sample(2,25)[1]>200 && sample(18,2)[1]>210,'preview');
            set('Height',0);
            ensure(!link.hasAttribute('href') && c('Submit').disabled,'recovery');
            doc.querySelector('input[value="fit"]').click();
            ensure(c('Height').value==='' && c('Width').value==='56','recovery');
            await inspect(await save(),56,25);
            break;
        }
        case 'camera': {
            await attach(['webp','jpg','png'].map(k=>pattern(k)));
            const archive=entries(await save());
            ensure(archive.size===3);
            for(const kind of ['webp','jpg','png']) {
                const content=archive.get('pier.'+kind);
                ensure(!new TextDecoder().decode(content).includes('Pier-41-marker'),'events');
                const point=await inspect(content,40,60);
                const tl=point(8,10),tr=point(32,10),bl=point(8,50),br=point(32,50);
                ensure(tl[0]>180 && tl[1]>140 && tr[2]>160 && bl[1]>150 && bl[0]<100 && br[0]>160 && br[1]<120,'preview');
            }
            break;
        }
        case 'bad-items': {
            await attach([pattern('motion','motion.webp'),new File(['?'],'fake.png'),await drawing()],1);
            ensure(['motion.webp','fake.png'].every(word=>c('Errors').textContent.includes(word)),'recovery');
            await inspect(await save(),76,48);
            list()[0].querySelector('button').click();
            ensure(!list().length && doc.activeElement===c('Choose'),'selection');
            break;
        }
        case 'new-files': {
            const names=()=>Array.from(win.dataLayer||[],e=>Array.from(e)).filter(e=>e[0]==='event' && e[2]?.tool_id==='image_resizer');
            const tracked=()=>{ link.addEventListener('click',e=>e.preventDefault(),{once:true}); link.click(); };
            c('Example').click();
            await waitFor(()=>idle() && list().length===2);
            ensure(entries(await save()).size===2);
            tracked();
            ensure(c('Handoff').hidden && names().length===0,'events');
            await attach([await drawing('sealed-name.png')]);
            ensure(c('Width').value==='1200','reset');
            await inspect(await save(),76,48);
            tracked();
            ensure(['tool_engaged','tool_success','file_downloaded'].every(key=>names().some(x=>x[1]===key)) &&
                !JSON.stringify(names()).includes('sealed-name') && !win.performance.getEntriesByType('resource').some(r=>r.name.includes('sealed-name')),'events');
            break;
        }
        case 'interrupt': {
            await attach([await drawing('start.png',700,400)]);
            c('Submit').click();
            ensure(!c('Stop').hidden);
            c('Stop').click();
            await waitFor(()=>idle() && c('Status').textContent.includes('Stopped'),'recovery');
            ensure(list().length===1 && link.hidden,'recovery');
            size(140);
            await inspect(await save(),140,80);
            break;
        }
        case 'too-large': {
            await attach([pattern('clear','curve.webp')]);
            size(5400,6000,true);
            ensure(c('Submit').disabled && c('Width').getAttribute('aria-invalid')==='true' &&
                c('Validation').textContent.includes('24'),'controls');
            size(16384,1,true);
            c('Submit').click();
            await waitFor(idle);
            ensure(link.hidden && c('Errors').textContent.includes('curve.webp'),'recovery');
            size(100,90,true);
            await inspect(await save(),100,90);
            break;
        }
        case 'compact': {
            const engage=element=>{ element.focus(); ensure(doc.activeElement===element,'controls'); element.click(); };
            engage(c('Example'));
            await waitFor(()=>idle() && list().length===2);
            set('Width',120);
            const last=list()[1], photo=last.querySelector('.resize-frame').getBoundingClientRect();
            ensure(Math.abs(photo.width/photo.height-1.5)<.06,'layout');
            await save();
            const remove=last.querySelector('button'), box=remove.getBoundingClientRect();
            ensure(box.width>=44 && box.height>=44 && last.querySelector('a').getBoundingClientRect().width>175,'bounds');
            engage(remove);
            ensure(list().length===1 && c('Submit').tabIndex===0,'controls');
            ensure((await save()).length>0 && link.download.endsWith('.png') &&
                doc.documentElement.scrollWidth<=win.innerWidth+1,'overflow');
            break;
        }
        default: throw Error('controls');
    }
}
