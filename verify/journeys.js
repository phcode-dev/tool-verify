import { requireThat as check, examine, sheets, locked, unpack } from './controls.js';
import { start, until, equal, visible, held, release, layout } from './entry.js';
import { pages, slug } from './plan.js';

const ext=slug.split('-').pop();
const mainName='drawings.pdf';
const docPages=[144,288];
const pair=()=>sheets(docPages);
const same=(a,b)=>a.length===b.length && a.every((v,i)=>v===b[i]);
const size=(width,dpi=72)=>({w:Math.ceil(width*dpi/72),h:5*dpi,dpi});
const printable=(widths=docPages,dpi=72)=>widths.map(w=>size(w,dpi));
const broken=()=>new Blob(['%PDF-1.7\nshort']);
function fits(doc){
    const root=doc.documentElement;
    check(root.scrollWidth<=root.clientWidth+1,'overflow');
}
function controls(app){
    const {get,doc,win,select,click,set,ready,output}=app;
    const rows=()=>[...get('List').children];
    const choose=dpi=>click(doc.querySelector('input[name$="Dpi"][value="'+dpi+'"]').closest('label'));
    function method(value){
        get('SizeMethod').value=value;
        get('SizeMethod').dispatchEvent(new win.Event('change',{bubbles:true}));
    }
    const idle=()=>until(()=>!get('Workbench').dataset.busy);
    const hasResults=()=>rows().map(el=>visible(el.querySelector('button')));
    const open=async (file=pair(),name=mainName,drop=false)=>{
        select([[name,file]],drop);
        await idle();
        check(get('Workbench').dataset.state==='populated' && get('Name').textContent===name && !visible(get('Error')),'selection');
    };
    const convert=async ()=>{
        click('Convert');
        await ready();
        check(visible(get('Zip')) && !visible(get('Error')),'preview');
    };
    const one=async (i,spec,base='drawings')=>{
        const out=await output(rows()[i-1].querySelector('button'));
        equal(out.name,base+'-page-'+i+'.'+ext);
        await examine(out.bytes,ext,spec);
        return out.bytes;
    };
    const archive=async (specs,base='drawings')=>{
        const zip=await output('Zip');
        equal(zip.name,base+'-'+ext+'s.zip');
        const files=await unpack(zip.bytes);
        const names=specs.map((s,i)=>s?base+'-page-'+(i+1)+'.'+ext:null);
        equal([...files.keys()],names.filter(Boolean));
        for(const [i,spec] of specs.entries())if(spec)await examine(files.get(names[i]),ext,spec);
        return zip.bytes;
    };
    return {...app,rows,choose,method,idle,hasResults,open,convert,one,archive};
}

export async function run(frame,item){
    const id=item.id;
    if(id==='unavailable' || id==='interrupt'){
        const fault=id==='unavailable',slot=fault?0:1;
        // Keep a failed import separate from the next page's renderer URL in WebKit.
        const page=pages[0];
        const target=fault?{...page,path:'/outage'+page.path,canonical:page.path}:page;
        const a=controls(await start(frame,{target}));
        a.select([[mainName,pair()]]);
        await held(slot);
        check(a.get('Workbench').dataset.busy==='opening','startup-timeout');
        if(!fault)a.click('Stop');
        await release(slot);
        await a.idle();
        check(a.get('Workbench').dataset.state==='empty' && !a.get('Choose').disabled,'recovery');
        if(fault){
            check(visible(a.get('Error')) && /renderer/i.test(a.get('Error').textContent),'recovery');
            return;
        }
        check(!visible(a.get('Error')),'recovery');
        await a.open();
        a.choose(72);
        await a.convert();
        await a.archive(printable());
        return;
    }
    if(id==='routes'){
        for(const target of pages){
            const app=controls(await start(frame,{target,width:342}));
            await app.open();
            app.choose('custom');
            app.set('Width','150');
            await app.doc.fonts.ready;
            fits(app.doc);
            check(!app.get('Convert').disabled && visible(app.get('SizeMethod')),'controls');
            if(target.lang==='de'){
                await app.language('ar');
                fits(app.doc);
                check(!app.get('Convert').disabled && app.get('Width').value==='150','active-language');
            }
        }
        return;
    }
    const narrow=id==='zoom'||id==='wrap';
    const a=controls(await start(frame,{width:narrow?320:390}));
    const {get,doc,win,rows,choose,method,idle,hasResults,open,convert,one,archive,click,set,select,language}=a;
    const selected=()=>rows().map(row=>row.querySelector('input').checked);
    if(id==='welcome'){
        check(get('Workbench').dataset.state==='empty' && visible(get('Choose')) && visible(get('Sample')) &&
            !visible(get('Zip')) && !visible(get('Settings')),'initial');
        check(!win.performance.getEntriesByType('resource').some(e=>/pdf-png-engine|pdf\.worker/.test(e.name)),'initial');
        fits(doc);
        return;
    }
    if(id==='orientations'){
        click('Sample');
        await a.ready();
        equal(rows().length,3);
        choose(72);
        await convert();
        const specs=[612,792,792].map(w=>({w,h:w===612?792:612,dpi:72,ink:false}));
        await archive(specs,'example');
        await one(3,specs[2],'example');
        return;
    }
    const bad={
        locked:[locked,/password/i],
        damaged:[broken,/damaged|incomplete/i],
        form:[()=>sheets([160],null,'form'),/xfa/i],
        count:[()=>sheets(Array(101).fill(90)),/100/]
    };
    if(bad[id]){
        const [make,why]=bad[id];
        select([['trial.pdf',make()]]);
        await idle();
        check(visible(get('Error')) && why.test(get('Error').textContent) && !get('Choose').disabled &&
            !visible(get('Document')),'recovery');
        await open();
        check(!get('Convert').disabled,'recovery');
        return;
    }
    if(id==='oversize'){
        await open(sheets([144,12000]));
        check(get('Convert').disabled && visible(rows()[1].querySelector('.is-error')),'bounds');
        set('Selection','1');
        await convert();
        await archive([size(144,150),null]);
        return;
    }
    if(id==='focus'){
        for(const key of ['Choose','Sample']){
            get(key).focus();
            check(doc.activeElement===get(key),'controls');
        }
        let received=false;
        get('Files').addEventListener('click',event=>{event.preventDefault();received=true;},{once:true});
        click('Choose');
        check(received,'controls');
        await open();
        get('Convert').focus();
        check(doc.activeElement===get('Convert'),'controls');
        await convert();
        const button=rows()[0].querySelector('button');
        button.focus();
        check(doc.activeElement===button,'controls');
        await one(1,size(144,150));
        click('Clear');
        check(doc.activeElement===get('Choose'),'controls');
        return;
    }
    if(id==='local'||id==='glyph'){
        const glyph=id==='glyph';
        await open(sheets([144],null,glyph?'omega':'private'));
        choose(72);
        await convert();
        const bytes=await one(1,{...size(144),glyph});
        if(!glyph){
            for(const el of [get('Name'),get('Selection'),rows()[0].querySelector('img')]){
                check(el.closest('[data-clarity-mask=true]'),'controls');
            }
            check(!new TextDecoder().decode(bytes).includes('example.invalid') &&
                !win.performance.getEntriesByType('resource').some(e=>e.name.includes('example.invalid')),'navigation');
        }
        return;
    }
    if(id==='zoom'||id==='wrap'){
        doc.documentElement.style.fontSize='130%';
        const name=id==='wrap'?'pages-'.repeat(27)+'2026.pdf':mainName;
        await open(pair(),name);
        choose('custom');
        set('Width','0');
        await doc.fonts.ready;
        await layout();
        fits(doc);
        check(visible(get('SizeError')) && get('Convert').disabled,'bounds');
        for(const key of ['Width','Height','Name','Selection','Convert']){
            const node=get(key);
            const rect=node.getBoundingClientRect();
            check(visible(node) && rect.left>=-1 && rect.right<=doc.documentElement.clientWidth+1,'layout');
        }
        set('Width','112');
        check(!get('Convert').disabled && get('Width').closest('[data-clarity-mask=true]'),'controls');
        return;
    }
    if(id==='tiny'){
        await open(sheets([48]));
        choose('custom');
        method('dpi');
        set('CustomDpi','1200');
        await convert();
        await one(1,size(48,1200));
        return;
    }
    if(id==='numbers'){
        await open(sheets([144,206,288]));
        set('Selection','1,3');
        choose(72);
        await convert();
        await archive([size(144),null,size(288)]);
        equal(hasResults(),[true,false,true]);
        await one(3,size(288));
        return;
    }
    await open(pair(),mainName,id==='from-folder');
    equal(rows().length,2,'selection');
    if(item.dpi){
        set('Selection',item.selection);
        choose(item.dpi);
        await convert();
        const specs=printable(docPages,item.dpi);
        if(item.selection==='1')specs[1]=null;
        await archive(specs);
        equal(hasResults(),specs.map(Boolean));
        return;
    }
    if(id==='choose'){
        set('Selection','2-1');
        check(visible(get('SelectionError')) && get('Convert').disabled,'selection');
        click('None');
        equal(selected(),[false,false]);
        check(get('Convert').disabled,'selection');
        click('All');
        equal(selected(),[true,true]);
        click(rows()[0].querySelector('input'));
        equal(get('Selection').value,'2','selection');
        check(!get('Convert').disabled && !visible(get('SelectionError')),'selection');
        return;
    }
    if(id==='box'||id==='width'||id==='density'){
        choose('custom');
        if(id==='density'){
            set('Width','0');
            method('dpi');
            set('CustomDpi','114');
            await convert();
            await archive(printable(docPages,114));
        }else{
            set('Width',id==='box'?'144':'216');
            if(id==='box')set('Height','270');
            await convert();
            await archive(id==='box'?[size(144,54),size(288,36)]:[size(144,108),size(288,54)]);
            if(id==='box'){
                set('Width','');
                check(!visible(get('Zip')),'preview');
                await convert();
                await archive(printable(docPages,54));
            }
        }
        return;
    }
    if(id==='bounds'||id==='typing'){
        choose('custom');
        if(id==='bounds'){
            for(const width of ['','1.2','16385','0']){
                set('Width',width);
                check(visible(get('SizeError')) && get('Convert').disabled,'bounds');
            }
            set('Width','8000');
            check(get('Convert').disabled && visible(rows()[0].querySelector('.is-error')),'bounds');
            method('dpi');
            set('CustomDpi','1201');
            check(visible(get('SizeError')) && get('Convert').disabled,'bounds');
        }else{
            set('Height','276');
            const input=get('Width');
            input.focus();
            input.select();
            const edited=doc.execCommand('insertText',false,'-');
            check(edited && input.validity.badInput,'events');
            check(get('Convert').disabled && visible(get('SizeError')),'bounds');
            set('Width','');
            check(!get('Convert').disabled,'bounds');
        }
        return;
    }
    if(id==='again'){
        choose('custom');
        set('Width','168');
        if(ext==='jpg')set('Quality','61');
        await convert();
        await one(1,size(144,84));
        click('Clear');
        await language('de');
        await open(sheets([168]),'proof.pdf');
        check(get('Width').value==='168' && visible(get('Width')) &&
            (ext!=='jpg'||get('Quality').value==='61') && !visible(get('Zip')),'reset');
        await convert();
        await archive([size(168)],'proof');
        return;
    }
    choose(72);
    if(id==='discard'){
        click('Convert');
        check(get('Workbench').dataset.busy==='converting','controls');
        click('Clear');
        await idle();
        await layout();
        check(get('Workbench').dataset.state==='empty' && !visible(get('Zip')) && !rows().length,'reset');
        await open(sheets([183]),'final.pdf');
        await convert();
        await archive([size(183)],'final');
        return;
    }
    if(id==='resume'||id==='encoder'){
        // Exercise a browser boundary once and restore it even when the check fails.
        const fallback=id==='encoder';
        const proto=win.HTMLCanvasElement.prototype;
        const method=fallback?'toBlob':'getContext';
        const original=proto[method];
        let hit=0;
        try{
            proto[method]=function(...args){
                if(!hit && this.width===144 && this.height===360 &&
                    (fallback?args[1]==='image/jpeg':args[0]==='2d')){
                    hit++;
                    if(!fallback)return null;
                    args[1]='image/png';
                }
                return original.apply(this,args);
            };
            await convert();
        }finally{proto[method]=original;}
        check(hit===1,'events');
        if(!fallback){
            equal(hasResults(),[false,true],'recovery');
            await one(2,size(288));
            await convert();
        }
        equal(hasResults(),[true,true]);
        await archive(printable());
        return;
    }
    if(id==='cancel'){
        let stopped=false;
        const observer=new win.MutationObserver(()=>{
            if(!stopped && visible(rows()[0].querySelector('button')) && !visible(rows()[1].querySelector('button')) &&
                get('Workbench').dataset.busy==='converting'){
                stopped=true;
                click('Stop');
            }
        });
        observer.observe(get('List'),{subtree:true,attributes:true,attributeFilter:['hidden']});
        try{
            click('Convert');
            await idle();
        }finally{observer.disconnect();}
        check(stopped,'controls');
        await idle();
        equal(hasResults(),[true,false],'recovery');
        await one(1,size(144));
        await convert();
        await archive(printable());
        return;
    }
    if(id==='retain')set('Selection','2');
    await convert();
    if(id==='paper'){
        await one(1,size(144));
    }else if(id==='detail'){
        const before=await one(1,size(144));
        set('Quality','43');
        check(!visible(get('Zip')) && !hasResults().some(Boolean),'reset');
        await convert();
        check(!same(before,await one(1,size(144))),'preview');
    }else if(id==='scale'){
        await archive(printable());
        choose(150);
        check(!visible(get('Zip')) && !hasResults().some(Boolean),'reset');
        await convert();
        await archive(printable(docPages,150));
    }else if(id==='retain'){
        const specs=[null,size(288)];
        const before=await archive(specs);
        for(const code of ['de','ar']){
            await language(code);
            equal(get('Name').textContent,mainName,'active-language');
            equal(selected(),[false,true],'active-language');
            check(get('Selection').value==='2' && visible(get('Zip')) && same(before,await archive(specs)),'active-language');
            fits(doc);
        }
    }else if(id==='keep'||id==='from-folder'){
        const prior=await archive(printable());
        const drop=id==='from-folder';
        select(drop?[['one.pdf',pair()],['two.pdf',pair()]]:[['failed.pdf',broken()]],drop);
        await idle();
        check(visible(get('Error')) && get('Name').textContent===mainName,'recovery');
        check(same(prior,await archive(printable())),'recovery');
    }else throw Error('controls');
}
