import {ok,until,picker,paint,pause} from './controls.js';
import {open,delayed,present,first,second,sheet} from './entry.js';
import {workspace} from './locales.js';

// Tiny synthetic image with independently known dimensions.
const icon='<img alt="tile" src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAMAAAACCAIAAAASFvFNAAAAEElEQVR4nGNQrjgMQQxwFgBOXAg1Lpb1IQAAAABJRU5ErkJggg==">';
const receipt='<table><thead><tr><th scope="col">Snack</th></tr></thead><tbody><tr><td>Plum</td></tr></tbody></table>';
const chapter='<h2>South</h2><p style="break-before:page">North</p>';
const logo=doc=>ok(doc.images.length===1&&doc.images[0].naturalWidth===3&&doc.images[0].naturalHeight===2,'preview');
function pageBreak(doc){
    const style=doc.defaultView.getComputedStyle(doc.querySelector('p'));
    ok(style.breakBefore==='page'||style.pageBreakBefore==='always','preview');
}
function bill(doc){
    const th=doc.querySelector('thead th');
    ok(th?.textContent==='Snack'&&th.scope==='col'&&doc.querySelector('td')?.textContent==='Plum','preview');
}
async function matrix(ui,item) {
    const {section,method,format}=item;
    const fragment={
        note:'<p>See you on Friday</p>',bill:receipt,goods:'<ol><li>Key</li><li>Towel</li></ol>',
        pre:'<pre><code>a &lt; b</code></pre>',chapter,logo:icon
    }[section];
    const rule='color:rgb(21, 49, 63)';
    const style=format==='rules'?'<style>.page{'+rule+'}</style>':
        format==='paper'?'<style>@media screen{.page{color:red}} @media print{.page{'+rule+'}}</style>':'';
    const body=style+'<section class="page"'+(format==='local'?' style="'+rule+'"':'')+'>Winter plan'+fragment+'</section>';
    const label=method==='clip'?'':method==='open'?'route.html':'route.htm';
    if(!label)ui.paste(body);
    else ui.choose(body,label,method==='drag');
    const doc=await ui.preview('Winter plan');
    const box=doc.querySelector('section.page');
    ok(ui.raw.value===body&&ui.name()===label,'sync');
    ok(box&&doc.defaultView.getComputedStyle(box).color==='rgb(21, 49, 63)','preview');
    if(section==='logo')logo(doc);
    if(section==='bill')bill(doc);
    if(section==='chapter')pageBreak(doc);
    if(section==='pre')ok(box.querySelector('pre code')?.textContent==='a < b','preview');
    if(section==='note')ok(box.querySelector('p')?.textContent==='See you on Friday','preview');
    if(section==='goods')ok([...box.querySelectorAll('li')].map(li=>li.textContent).join('/')==='Key/Towel','preview');
    await present(ui);
    ok(ui.page()===doc&&ui.name()===label&&ui.raw.value===body,'sync');
}

async function media(ui,id) {
    const before=async()=>JSON.stringify(await (await fetch('/counts')).json());
    const remote=await before();
    const content={
        photo:icon,corrupt:'<img src="data:image/png;base64,AAAA">',many:icon.repeat(65),
        onPaper:'<style>img{display:none}@media print{img{display:block}}</style>'+icon,
        missing:'<img src="/media-note.png"><link rel="stylesheet" href="/media-link">',
        internal:'<style>p{margin:12px}</style><p style="padding:7px">Plum</p>',
        requests:'<script src="/media-link"></script><img src="/media-blue.png"><iframe src="/media-path.png"></iframe>',
        paginate:chapter,onlyPrint:'<style>@media print{strong{font-size:28px}}</style><strong>Evening</strong>',
        head:receipt,unicode:'<p lang="ar" dir="rtl">مرحبا</p><p>夕方 🍐 café</p>',
        literal:'<p>&lt;img src=x&gt; &amp; &quot;pears&quot;</p>',
        markup:'<p><b>Dry</b> <em>goods</em></p>',
        old:'<center><font color="red">Fruit</font></center>',
        picture:'<picture><source srcset="/media-blue.png">'+icon+'</picture>',
        hidden:'<p style="color:transparent">Spare</p><p style="display:none">Internal</p>',
        media:'<style>@media screen{b{display:none}} @media print{i{display:none}}</style><b>Letter</b><i>Menu</i>'
    }[id];
    ok(content,'initial');
    const html='<div>Morning</div>'+content;
    ui.choose(html);
    if(id==='many'||id==='corrupt'){
        await ui.failed();
        return ok(ui.button.disabled&&!ui.page(),'feedback');
    }
    const doc=await ui.preview('Morning');
    const style=k=>doc.defaultView.getComputedStyle(doc.querySelector(k));
    ok(ui.name()===sheet&&ui.raw.value===html,'sync');
    if(['photo','onPaper','picture'].includes(id))logo(doc);
    if(id==='onPaper')ok(style('img').display==='block','preview');
    if(id==='head')bill(doc);
    if(id==='paginate')pageBreak(doc);
    if(id==='onlyPrint')ok(style('strong').fontSize==='28px','preview');
    if(id==='internal')ok(style('p').marginLeft==='12px'&&style('p').paddingTop==='7px','preview');
    if(id==='media')ok(style('b').display!=='none'&&style('i').display==='none','preview');
    if(id==='old')ok(doc.querySelector('center font')?.textContent==='Fruit','preview');
    if(id==='unicode')ok(doc.querySelector('[dir=rtl]')?.textContent==='مرحبا'&&ui.content().includes('夕方 🍐 café'),'preview');
    if(id==='markup')ok(doc.querySelector('b')?.textContent==='Dry'&&doc.querySelector('em')?.textContent==='goods','preview');
    if(id==='literal')ok(!doc.images.length&&ui.content().includes('<img src=x> & "pears"'),'preview');
    if(id==='hidden')ok(!ui.content().includes('Spare')&&!doc.body.innerText.includes('Internal'),'preview');
    if(id==='missing'||id==='requests'){
        ok(!doc.querySelector('script,link,iframe,img[src]')&&ui.message.textContent.includes('missing'),'preview');
        ok(doc.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content.includes("default-src 'none'"),'preview');
    }
    await present(ui);await paint();
    ok(await before()===remote,'requests');
}
async function files(ui,id) {
    const {get,preview,failed,button,page,choose,raw,content,name,clear,keep,paste,doc,win}=ui;
    const limit=1024*1024;
    if(id==='demo'){
        get('exampleHtml').click();
        const d=await preview('Mirror Lake');
        return ok(d.defaultView.getComputedStyle(d.querySelector('nav')).display==='none'&&get('printHandoff').hidden,'preview');
    }
    if(id==='noPage'){
        paste('<p style="opacity:0">Quiet</p>');
        await failed();return ok(button.disabled&&!page(),'preview');
    }
    if(id==='sig'||id==='edge'){
        const text=id==='sig'?'\ufeff'+first:first.padEnd(limit,' ');
        choose(text);await preview('Portland');
        return ok(raw.value===(id==='edge'?text:first)&&name()===sheet,'selection');
    }
    if(id==='lastText'){
        paste(first);paste(second);
        await preview('Seaside');await pause(182);
        return ok(raw.value===second&&!content().includes('Portland'),'sync');
    }
    if(id==='damaged'||id==='lastRead'){
        const native=win.File.prototype.arrayBuffer;
        let release;
        try {
            win.File.prototype.arrayBuffer=function(){
                if(this.name!==sheet)return native.call(this);
                if(id==='damaged')return Promise.reject(new Error('read'));
                return new Promise(yes=>{release=()=>yes(native.call(this));});
            };
            choose();
            if(id==='damaged'){await failed();return ok(!page()&&button.disabled&&!name(),'selection');}
            await until(()=>!!release);
            choose(second,'other.htm');await preview('Seaside');
            release();await pause(166);await paint();
            return ok(raw.value===second&&name()==='other.htm'&&!content().includes('Portland'),'sync');
        }finally{win.File.prototype.arrayBuffer=native;}
    }
    choose();await preview('Portland');
    ok(raw.value===first&&name()===sheet&&!get('printHandoff').hidden,'selection');
    const retain=keep();
    if(id==='load')return present(ui);
    if(id==='reset')return clear();
    if(id==='panel'||id==='reopen'){
        clear();
        choose(first,sheet,id==='panel');await preview('Portland');
        return ok(raw.value===first&&name()===sheet,'selection');
    }
    if(id==='stay'){
        picker(doc,doc.body,second,'stray.html',true);await paint();return retain();
    }
    if(id==='keepPaper'||id==='ontoPaper'){
        const good=id==='ontoPaper';
        // Hit-test the displayed paper. A sandbox may route the drag to
        // its enclosing viewport instead of the inner document.
        const frame=get('htmlPreview'), area=get('viewer');
        area.scrollIntoView({block:'center'});
        await paint();
        const rect=area.getBoundingClientRect(), x=rect.x+rect.width/2, y=rect.y+rect.height/2;
        let hit=doc.elementFromPoint(x,y);
        ok(hit&&area.contains(hit),'bounds');
        if(hit===frame){
            const inner=frame.getBoundingClientRect();
            hit=page().elementFromPoint(x-inner.x-frame.clientLeft,y-inner.y-frame.clientTop);
            ok(hit&&hit.ownerDocument===page(),'bounds');
        }
        choose(second,good?'new.htm':'stray.pdf',hit);
        if(!good){await failed();return retain();}
        await preview('Seaside');
        return ok(raw.value===second&&name()==='new.htm','selection');
    }
    if(id==='keep'||id==='wrong'||id==='badBytes'||id==='blank'||id==='huge'||id==='pdf'||id==='several'||id==='recover'){
        if(id==='several'){
            const transfer=new win.DataTransfer();
            for(const f of ['one.html','two.html'])transfer.items.add(new win.File([second],f));
            const input=get('htmlFile');input.files=transfer.files;
            input.dispatchEvent(new win.Event('change',{bubbles:true}));
        }else{
            const data={keep:'<div style="visibility:hidden">Hidden</div>',badBytes:new Uint8Array([0xc3,0x28]),blank:'  ',
              huge:first.padEnd(limit+1,'a'),pdf:'%PDF-1.6\nHeader',recover:'',wrong:second}[id];
            choose(data,id==='wrong'?'x.txt':'two.htm');
        }
        await failed();retain();
        ok(ui.message.textContent.includes('still open'),'feedback');
        if(id==='recover'){
            await present(ui);retain();
            ok(ui.message.dataset.state!=='error','feedback');
        }
        return;
    }
    if(['unavailable','failure','twice','dismiss'].includes(id)){
        await present(ui,id==='twice'?'failure':id);retain();
        if(id==='twice'){
            await present(ui);retain();
            ok(ui.message.dataset.state!=='error','feedback');
        }
        return;
    }
    if(id==='again'||id==='refresh'){
        const original=page();
        if(id==='refresh')await present(ui);
        const label=id==='again'?sheet:'newer.htm';
        choose(second,label);await preview('Seaside');
        ok(page()!==original&&name()===label&&raw.value===second,'sync');
        return present(ui);
    }
    if(['repair','adjust','newText'].includes(id)){
        if(id==='adjust')await present(ui);
        if(id==='repair'){
            paste('%PDF-1.4\nFile');await failed();
            ok(button.disabled&&name()===sheet&&!page(),'preview');
        }
        paste(second);
        ok(button.disabled,'initial');
        await preview('Seaside');
        ok(raw.value===second&&name()===sheet&&!content().includes('Portland'),'sync');
        return present(ui);
    }
    throw Error('selection');
}

export async function run(frame,item){
    const ui=await open(frame,item);
    if(item.slot!==undefined)return delayed(ui,item);
    await ui.ready();
    if(item.section)return matrix(ui,item);
    if(['phone','keys','locale','rtl','narrow'].includes(item.id))return workspace(ui,item.id);
    if(['photo','corrupt','many','onPaper','missing','internal','requests','paginate','onlyPrint','head','unicode','literal',
        'markup','old','picture','hidden','media'].includes(item.id))return media(ui,item.id);
    return files(ui,item.id);
}
