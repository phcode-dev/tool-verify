import { requireThat as ok, until } from './controls.js';
import { state, release, waitSlot } from './entry.js';
import { change } from './locales.js';

const raw = 'Salt &amp; pepper &#169;';
const cooked = 'Salt & pepper ©';
const quoted = 'Salt &amp;amp; pepper &amp;#169;';
function reveal(ui, side) {
    if (ui.get('hdShow'+side).offsetWidth) ui.click('hdShow'+side);
    ok(ui.get('hd'+side+'Pane').offsetHeight,'layout');
}
function mode(ui, encode) {
    const radio=ui.get(encode?'hdEncode':'hdDecode');
    const button=radio.labels[0];
    ok(button.offsetWidth>=44&&button.offsetHeight>=44,'bounds');
    button.click();
    ok(radio.checked,'controls');
}
async function output(ui, value) {
    await until(()=>ui.get('hdResult').value===value,'preview');
    ok(!ui.get('hdDownload').disabled&&!ui.get('hdCopy').disabled,'controls');
}
function unavailable(ui) {
    ok(!ui.get('hdResult').value&&ui.get('hdDownload').disabled&&ui.get('hdCopy').disabled,'controls');
}
async function save(ui, name, text) {
    reveal(ui,'Result');
    await ui.download('hdDownload',name,text);
}
async function read(ui, data, name='yard.html') {
    ui.load(data,name);
    await until(()=>ui.input.value===data.replace(/\r\n?/g,'\n')&&ui.name.textContent===name,'selection');
}
const pairs={
    symbols:['&pound; &copy; &lt;&gt;', '£ © <>', '&amp;pound; &amp;copy; &amp;lt;&amp;gt;'],
    codes:['&#90; &#x2600;', 'Z ☀', '&amp;#90; &amp;#x2600;'],
    world:['£ € ©', '£ € ©', '&pound; &euro; &copy;'],
    tag:['<i>"Tea" & water</i>', '<i>"Tea" & water</i>', '&lt;i&gt;&quot;Tea&quot; &amp; water&lt;/i&gt;']
};
async function transform(ui, item) {
    const [text, plain, escaped]=pairs[item.style];
    const suffix={note:'txt',page:'htm',source:'html'}[item.source];
    const encode=item.direction==='write';
    if(encode)mode(ui,true);
    if(suffix)await read(ui,text,'mint.draft.'+suffix);
    else ui.paste(text);
    const value=encode?escaped:plain;
    await output(ui,value);
    ok(ui.input.value===text,'selection');
    await save(ui,(suffix?'mint.draft_':'')+(encode?'encoded.txt':'decoded.txt'),value);
}
const reads={
    boundary:['&pound &qxyz; &#78 &#xAF; &pound;', '&pound &qxyz; &#78 ¯ £'],
    numbers:['&#xDFFF;&#x110042; &#x80; &#0;', '�� € �'],
    twice:['&amp;quot;X&amp;quot;', '&quot;X&quot;'],
    marks:['&quot;It&apos;s here&quot;', '"It\'s here"'],
    spaces:['&#9;&nbsp;&#10;', '\t\u00a0\n'],
    literal:['42% plus+minus %7E','42% plus+minus %7E'],
    comments:['<!-- &#33; --><script type="text/plain">&gt;</script>', '<!-- ! --><script type="text/plain">></script>']
};
const errors={
    suffix:['A','wrong.rtf','Type'],unknown:[new Uint8Array([0xf4,0x91,0x80,0x80]),'bad.htm','Encoding'],
    empty:['','zero.txt','Empty'],binary:['x\0y','bits.htm','Encoding'],excess:['ø'.repeat(131072)+'a','many.txt','Large']
};
async function rejected(ui, bad) {
    const [bytes,filename,reason]=bad;
    ui.load(bytes,filename);
    await until(()=>!ui.get('hdFileError').hidden&&ui.get('hdFileError').textContent===ui.get('hdText'+reason).textContent,'recovery');
}
async function interrupted(ui) {
    const proto=ui.win.File.prototype, before=proto.arrayBuffer;
    let resume,returned;
    proto.arrayBuffer=async function() {
        await new Promise(resolve=>{resume=resolve;});
        const data=await before.call(this);
        returned=true;
        return data;
    };
    try {
        ui.load(raw);
        await until(()=>resume);
        ui.paste('Day &amp; night');
        await output(ui,'Day & night');
        resume();
        await until(()=>returned);
        await output(ui,'Day & night');
        ok(ui.name.textContent==='source.txt');
    } finally {
        resume?.();
        proto.arrayBuffer=before;
    }
}
async function layout(ui,wide) {
    const lines='&nbsp; Rain\n'.repeat(280);
    await read(ui,lines);
    mode(ui,true);
    const target='&amp;nbsp; Rain\n'.repeat(280);
    await output(ui,target);
    reveal(ui,'Result');
    if(wide) {
        for(const size of [1024,768,320,1150]) {
            ui.frame.width=size;
            await until(()=>Math.abs(ui.doc.documentElement.clientWidth-size)<26,'layout');
            // A new frame width is observable before its media query change is delivered.
            const role=size>960?'region':'tabpanel';
            await until(()=>['Source','Result'].every(side=>
                ui.get('hd'+side+'Pane').getAttribute('role')===role),'layout');
            reveal(ui,'Result');
            const box=part=>ui.get('hd'+part+'Frame').getBoundingClientRect();
            if(size>960) {
                const a=box('Source'),b=box('Result');
                ok(a.width>0&&Math.abs(a.top-b.top)<2&&Math.abs(a.height-b.height)<2,'alignment');
            }
            ok(ui.doc.documentElement.scrollWidth<=size+1,'overflow');
            ok(ui.input.value===lines&&ui.name.textContent==='yard.html'&&ui.get('hdEncode').checked);
            await output(ui,target);
        }
    } else {
        const pane=ui.get('hdResultEditor').querySelector('.cm-scroller');
        await until(()=>pane.scrollHeight>pane.clientHeight+300,'layout');
        pane.scrollTop=pane.scrollHeight;
        await until(()=>pane.scrollTop>300,'layout');
        reveal(ui,'Source');
        mode(ui,false);
        await output(ui,'\u00a0 Rain\n'.repeat(280));
        ok(ui.input.value===lines);
    }
}

async function checkKeyboard(ui) {
    const {doc,get}=ui;
    get('hdSourceTitle').click();
    ok(doc.activeElement===doc.querySelector('#hdSourceEditor .cm-content'),'selection');
    get('hdEncode').focus();
    ok(doc.activeElement===get('hdEncode'),'selection');
    mode(ui,true);
    await output(ui,quoted);
    const tabs=doc.querySelector('[role=tablist]');
    ok(tabs?.querySelector('[aria-selected=true]')===get('hdShowSource'),'labels');
    get('hdShowSource').focus();
    for(const [key,side] of [['End','Result'],['ArrowLeft','Source'],['ArrowRight','Result'],['Home','Source']]){
        doc.activeElement.dispatchEvent(new ui.win.KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));
        const selected=tabs.querySelector('[aria-selected=true]');
        ok(selected===get('hdShow'+side)&&doc.activeElement===selected&&selected.tabIndex===0,'selection');
        const content=get(selected.getAttribute('aria-controls'));
        ok(content.offsetHeight&&content.getAttribute('aria-labelledby')===selected.id&&
            content.getAttribute('role')==='tabpanel','labels');
    }
    await output(ui,quoted);
}
async function translate(ui) {
    const {doc,win,get}=ui;
    mode(ui,true);
    await output(ui,quoted);
    await until(()=>doc.querySelector('.language-option[data-lang="ar"]'),'language-menu');
    doc.querySelector('.language-option[data-lang="ar"]').click();
    await waitSlot(6);
    try { await change(ui,'es'); }
    finally { await release(6); }
    await until(()=>win.performance.getEntriesByType('resource').some(entry=>
        entry.responseEnd>0&&new URL(entry.name).pathname.endsWith('/ar.json')),'translation');
    await new Promise(resolve=>setTimeout(resolve,350));
    ok(doc.documentElement.lang==='es'&&win.localStorage.getItem('phcode-language')==='es','active-language');
    ok(ui.input.value===raw&&ui.name.textContent==='yard.html'&&get('hdEncode').checked);
    await output(ui,quoted);
    await save(ui,'yard_encoded.txt',quoted);
}
export async function task(ui,item) {
    const {input,get,doc,load,click,paste,name}=ui;
    const id=item.id;
    if(item.source)return transform(ui,item);
    if(id==='tour') {
        click('hdExample');
        await state(ui,'Changed');
        const first=input.value,after=get('hdResult').value;
        ok(first.includes('&amp;')&&after.includes('North & West · → ✓')&&after.includes('&lt;span&gt; &copy'));
        mode(ui,true);
        await until(()=>get('hdResult').value.includes('North &amp;amp; West'));
        mode(ui,false);
        ok(input.value===first);
        await output(ui,after);
        return save(ui,'decoded.txt',after);
    }
    if(id==='initial'){
        unavailable(ui);
        ok(get('hdClear').disabled&&!get('hdExample').disabled);
        return;
    }
    if(reads[id]){
        const [origin,target]=reads[id];
        paste(origin);
        await output(ui,target);
        await state(ui,id==='spaces'?'Whitespace':origin===target?'Unchanged':'Changed');
        return save(ui,'decoded.txt',target);
    }
    if(errors[id]){
        await rejected(ui,errors[id]);
        unavailable(ui);
        await read(ui,raw);
        await output(ui,cooked);
        ok(get('hdFileError').hidden);
        return;
    }
    if(id==='maximum'||id==='larger') {
        const large=id==='larger';
        const data=large?'&'.repeat(262144):'ø'.repeat(131072);
        if(large)mode(ui,true);
        await read(ui,data);
        const result=large?'&amp;'.repeat(262144):data;
        await output(ui,result);
        await save(ui,large?'yard_encoded.txt':'yard_decoded.txt',result);
        if(!large) {
            reveal(ui,'Source');
            paste('.');
            await state(ui,'Large');
            unavailable(ui);
        }
        return;
    }
    if(id==='racing')return interrupted(ui);
    if(id==='rotate'||id==='read')return layout(ui,id==='rotate');
    if(id==='save') {
        load('\ufeffQ\r\n&amp;\r\n&#x3a3;&#9;','pie.one.HTM');
        await output(ui,'Q\n&\nΣ\t');
        return save(ui,'pie.one_decoded.txt','Q\r\n&\r\nΣ\t');
    }
    if(id==='long'){
        const data=Array.from({length:3600},(_,i)=>'Row '+i+'\n').join('');
        load(raw+'\n'+data+'&#38;');
        const target=cooked+'\n'+data+'&';
        await output(ui,target);
        return save(ui,'yard_decoded.txt',target);
    }
    if(id==='inert') {
        const tag='<img src="/quiet-lamp.png"><script type="text/plain">Warm</script><iframe src="/quiet-room"></iframe>';
        paste(tag.replaceAll('<','&lt;').replaceAll('>','&gt;'));
        await output(ui,tag);
        ok(!doc.querySelector('#hdPanel img, #hdPanel iframe, #hdPanel script'),'isolation');
        ok(!ui.win.performance.getEntriesByType('resource').some(e=>e.name.includes('/quiet-')),'isolation');
        return;
    }
    if(id==='outdated'){
        await read(ui,'\u0099');
        await output(ui,'\u0099');
        mode(ui,true);
        await state(ui,'Control');
        unavailable(ui);
        mode(ui,false);
        await output(ui,'\u0099');
        return save(ui,'yard_decoded.txt','\u0099');
    }
    await read(ui,raw);
    await output(ui,cooked);
    if(id==='focus')return checkKeyboard(ui);
    if(id==='translate')return translate(ui);
    if(id==='both-ways'){
        mode(ui,true);
        await output(ui,quoted);
        ok(input.value===raw&&name.textContent==='yard.html');
        await save(ui,'yard_encoded.txt',quoted);
        mode(ui,false);
        await output(ui,cooked);
        ok(input.value===raw&&name.textContent==='yard.html');
        return save(ui,'yard_decoded.txt',cooked);
    }
    if(id==='drop'){
        await read(ui,'&#x41;');
        await output(ui,'A');
        const dispatch=target=>{
            const dataTransfer=ui.data('&#x42;','bee.txt');
            target.dispatchEvent(new ui.win.DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer}));
            dataTransfer.items.clear();
        };
        dispatch(doc.querySelector('h1'));
        await output(ui,'A');
        dispatch(doc.querySelector('#hdSourceEditor .cm-content'));
        await output(ui,'B');
        ok(name.textContent==='bee.txt');
        return save(ui,'bee_decoded.txt','B');
    }
    if(id==='discard'){
        mode(ui,true);
        for(const bad of [errors.unknown,errors.suffix,errors.empty,['\u0089','x.txt','Control']]) {
            await rejected(ui,bad);
            ok(input.value===raw&&name.textContent==='yard.html');
            await output(ui,quoted);
        }
        return save(ui,'yard_encoded.txt',quoted);
    }
    if(id==='remove'){
        click('hdClear');
        await state(ui,'Ready');
        unavailable(ui);
        ok(!input.value&&get('hdClear').disabled&&!get('hdExample').hidden);
        return;
    }
    if(id==='denied'){
        Object.defineProperty(ui.win.navigator,'clipboard',{value:undefined,configurable:true});
        doc.execCommand=()=>false;
        reveal(ui,'Result');
        click('hdCopy');
        const alert=()=>get('hdResultPane').querySelector('[role=alert]');
        await until(alert,'copy');
        await output(ui,cooked);
        mode(ui,true);
        await output(ui,quoted);
        ok(!alert(),'copy');
        return;
    }
    if(id==='answers'){
        const list=Array.from(doc.querySelectorAll('#faq details'));
        ok(list.length===5);
        for(const row of list){
            if(!row.open)row.querySelector('summary').click();
            await until(()=>row.open&&row.querySelector('p').offsetHeight>0,'controls');
        }
        const table=doc.querySelector('.hd-symbols');
        const parent=table.closest('details');
        if(!parent.open)parent.querySelector('summary').click();
        await until(()=>table.offsetWidth>0,'controls');
        const rows=Array.from(table.querySelectorAll('tbody tr'));
        ok(rows.length===6&&doc.querySelector('.related-tools a[href$="url-encode-decode.html"]'),'labels');
        await output(ui,cooked);
        for(const row of rows){
            const cells=Array.from(row.cells,c=>c.textContent);
            await read(ui,cells.slice(0,3).join('/'));
            await output(ui,Array(3).fill(cells[3]).join('/'));
        }
        return;
    }
    throw Error('controls');
}
