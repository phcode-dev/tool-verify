import { requireThat as ok, until } from './controls.js';
import { state, waitSlot, release } from './entry.js';
import { change } from './locales.js';

const fruit = '<p style="margin:1em">Pear</p>';
const short = '<p>Pear</p>';
const reset = async (ui, data, name) => {
    ui.load(data, name);
    await until(() => ui.input.value === data.replace(/\r\n?/g,'\n'));
};

function option(ui, name) {
    const input = ui.doc.querySelector('#hcSettings [name='+name+']');
    if (!input.offsetWidth) ui.click('hcToggle');
    const old = input.checked;
    const label = input.labels[0];
    ok(label.offsetHeight >= 44 && label.offsetWidth >= 44, 'bounds');
    label.click();
    ok(input.checked !== old, 'controls');
}
function show(ui, name) {
    if (ui.get('hcShow'+name).offsetWidth) ui.click('hcShow'+name);
    ok(ui.get('hc'+name+'Pane').offsetWidth, 'controls');
}
async function result(ui, text) {
    await until(() => ui.get('hcPanel').dataset.state !== 'Busy' &&
        ui.get('hcResult').value === text,'preview');
    const empty = !text.trim();
    ok(ui.get('hcCopy').disabled === empty && ui.get('hcDownload').disabled === empty, 'controls');
}

const choices = ['styles','classes','spans','comments'];
const head = '<!doctype html><html lang="en"><head><title>Harvest</title></head><body>';
const foot = '</body></html>';
async function combine(ui, item) {
    const format = body => item.full ? head+body+foot : body;
    const text = 'Crème &amp; <a href="./list">fruit</a>';
    const fragment = '<div style="color:gold" class="ripe"><span>'+text+'</span><!--first--></div>';
    const source = format(fragment);
    if (item.fromDisk) ui.load(source);
    else ui.paste(source);
    await state(ui,'Changed');
    const active = bit => Boolean(item.flags & (1<<bit));
    for (const [bit,key] of choices.entries()) {
        if (active(bit) !== (bit===0)) option(ui,key);
    }
    const tag = '<div'+(active(0) ? '' : ' style="color:gold"')+(active(1) ? '' : ' class="ripe"')+'>';
    const want = format(tag+(active(2) ? text : '<span>'+text+'</span>')+(active(3) ? '' : '<!--first-->')+'</div>');
    await result(ui,want);
    ok(ui.get('hcPanel').dataset.state === (item.flags ? 'Changed' : 'Unchanged'));
    ok(ui.input.value === source && ui.get('hcResultName').textContent ===
        (item.fromDisk ? 'yard_cleaned.html' : 'cleaned.html'),'selection');
    if (item.flags===15) {
        show(ui,'Result');
        await ui.download('hcDownload',item.fromDisk ? 'yard_cleaned.html' : 'cleaned.html',want);
    }
}

const sampleText = '<span id="local" lang="de">Äpfel</span><span aria-hidden="true">3</span>';
const literals = '<pre>  Fresh\n &lt;!-- --&gt;</pre><textarea><span>red</span></textarea>';
const script = '<script type="text/plain"><span style="color:blue">inert</span></script>';
const foreign = '<svg><desc class="extra">Plum</desc></svg><math><mo style="color:blue">+</mo></math>';
const samples = {
    'trim-all':['<b class="a"><span style="color:red">1</span><!--two--></b>','<b>1</b>'],
    depth:['<span>A<span>B</span><strong>C</strong></span>','AB<strong>C</strong>'],
    access:['<span>'+sampleText+'</span>',sampleText],
    encoded:['<p class=x>&copy; 11&#160;kg 🍎</p>','<p>&copy; 11&#160;kg 🍎</p>'],
    'sample-js':[script+'<!--remove-->',script],
    quoted:['<span>'+literals+'</span>',literals],
    inactive:['<template><a href="/" style="margin:0">Up</a></template>','<template><a href="/">Up</a></template>'],
    cells:['<td class="cell" rowspan=2>5</td>','<td rowspan=2>5</td>'],
    formula:[foreign+fruit,foreign+short]
};

async function reverse(ui,id) {
    const source = '<div class="pick" style="margin:2em"><span>Apple</span><!--note--></div>';
    const normal = '<div class="pick"><span>Apple</span><!--note--></div>';
    const [control, changed] = {
        paint:['styles',source], groups:['classes','<div><span>Apple</span><!--note--></div>'],
        wrap:['spans','<div class="pick">Apple<!--note--></div>'],
        notes:['comments','<div class="pick"><span>Apple</span></div>']
    }[id];
    ui.load(source,'fruit.htm');
    await result(ui,normal);
    const read = () => choices.map(name => ui.doc.querySelector('[name='+name+']').checked);
    const start = read();
    for (const [index,value] of [changed, normal].entries()) {
        option(ui,control);
        await result(ui,value);
        const active = read();
        ok(start.every((was,i)=> active[i] === (index===0 && choices[i]===control ? !was : was)));
        ok(ui.input.value===source && ui.name.textContent==='fruit.htm');
    }
    await ui.download('hcDownload','fruit_cleaned.html',normal);
}

async function replacement(ui) {
    await reset(ui,fruit,'pear.html');
    await result(ui,short);
    for (const [bad, filename] of [['', 'none.htm'],['no','pear.css'],['<b class="a" class="b">M</b>', 'two.htm']]) {
        ui.load(bad,filename);
        await until(()=>!ui.get('hcFileError').hidden && ui.get('hcPanel').dataset.state==='Changed','recovery');
        await result(ui,short);
        ok(ui.name.textContent==='pear.html' && ui.input.value===fruit);
    }
    await ui.download('hcDownload','pear_cleaned.html',short);
}
async function race(ui) {
    const proto=ui.win.File.prototype, read=proto.arrayBuffer;
    let release, finished=false;
    proto.arrayBuffer=async function() {
        await new Promise(done=>{ release=done; });
        const bytes=await read.call(this);
        finished=true;
        return bytes;
    };
    try {
        ui.load(fruit);
        await until(()=>release);
        ui.paste('<i>Tree</i>');
        await until(()=>ui.input.value==='<i>Tree</i>');
        release();
        await until(()=>finished);
        await result(ui,'<i>Tree</i>');
        ok(ui.name.textContent==='index.html');
    } finally {
        proto.arrayBuffer=read;
    }
}
async function size(ui, excess) {
    const source = 'ß'.repeat(262144)+(excess?'!':'');
    ui.load(source);
    if (excess) {
        await until(()=>!ui.get('hcFileError').hidden);
        ok(!ui.input.value && ui.get('hcCopy').disabled);
        ui.paste(source);
        await state(ui,'Large');
        ok(ui.get('hcDownload').disabled);
    } else {
        await result(ui,source);
        ok(ui.input.value===source);
        await ui.download('hcDownload','yard_cleaned.html',source);
        ui.click('hcClear');
        ui.paste(source);
        await result(ui,source);
    }
}
async function narrow(ui,landscape) {
    const unit = '<p style="font-size:small">June</p>\n';
    const sources = unit.repeat(190);
    const target = '<p>June</p>\n'.repeat(190);
    ui.load(sources);
    await result(ui,target);
    show(ui,'Result');
    if (landscape) {
        for (const size of [1024, 767, 320, 1150]) {
            ui.frame.width=size;
            await until(()=>Math.abs(ui.doc.documentElement.clientWidth-size)<26,'layout');
            show(ui,'Result');
            const rect = name=>ui.get('hc'+name+'Frame').getBoundingClientRect();
            if(size>960) {
                const a = rect('Source'), b = rect('Result');
                ok(a.width>0 && Math.abs(a.top-b.top)<=1 && Math.abs(a.height-b.height)<=1,'alignment');
            }
            ok(ui.doc.documentElement.scrollWidth<=size+1,'overflow');
            ok(ui.input.value===sources && ui.get('hcResult').value===target && ui.name.textContent==='yard.html');
        }
    } else {
        const scroller=ui.get('hcResultEditor').querySelector('.cm-scroller');
        await until(()=>scroller.scrollHeight>scroller.clientHeight+300,'layout');
        scroller.scrollTop=scroller.scrollHeight;
        await until(()=>scroller.scrollTop>300,'layout');
        show(ui,'Source');
        option(ui,'styles');
        await result(ui,sources);
        ok(ui.input.value===sources);
    }
}

export async function task(ui, item) {
    const { get, doc, input, name, click, load, paste } = ui, { id } = item;
    if (Number.isInteger(item.flags)) return combine(ui,item);
    if (['paint','groups','wrap','notes'].includes(id)) return reverse(ui,id);
    if (samples[id]) {
        const [raw,clean] = samples[id];
        await reset(ui,raw);
        for (const choice of choices.slice(1)) option(ui,choice);
        await result(ui,clean);
        ok(input.value===raw);
        return;
    }
    if (id==='tour') {
        click('hcExample');
        await state(ui,'Changed');
        const body=input.value, basic=get('hcResult').value;
        ok(body.includes('MsoNormal') && basic.includes('MsoNormal') && !basic.includes(' style='));
        option(ui,'classes'); option(ui,'spans');
        await state(ui,'Changed');
        const final=get('hcResult').value;
        ok(final.includes('See <a href="./map">map</a>.') && !final.includes('MsoNormal'));
        show(ui,'Result');
        await ui.download('hcDownload','cleaned.html',final);
        option(ui,'classes'); option(ui,'spans');
        await result(ui,basic);
        ok(input.value===body);
        return;
    }
    if (id==='visibility') {
        const after='<label hidden>7</label><p class="quiet">B</p>';
        paste('<p style="display:none">A</p>'+after);
        return result(ui,'<p>A</p>'+after);
    }
    if (id==='keep-code') {
        paste(short);await state(ui,'Unchanged');return result(ui,short);
    }
    if (id==='no-text') {
        const note='<!--summer-->';
        load(note);await result(ui,note);
        option(ui,'comments');await state(ui,'Empty');await result(ui,'');
        option(ui,'comments');return result(ui,note);
    }
    if (id==='partial') {
        paste('<p style="green');await state(ui,'Markup');
        ok(get('hcDownload').disabled);
        load(fruit);return result(ui,short);
    }
    if (id==='unicode') {
        load(new Uint8Array([240,159,140]));
        await until(()=>!get('hcFileError').hidden);
        ok(!input.value && get('hcDownload').disabled);
        await reset(ui,'<i>🍓</i>');
        return result(ui,'<i>🍓</i>');
    }
    if (id==='too-many'||id==='exact') return size(ui,id==='too-many');
    if (id==='read-race') return race(ui);
    if (id==='keep-name') return replacement(ui);
    if (id==='landscape'||id==='scroll') return narrow(ui,id==='landscape');
    if (id==='save'||id==='long') {
        const joiner=id==='save'?'\r\n':'<hr>\n'.repeat(4000);
        load(fruit+joiner+fruit,'Arboretum.1.HTM');
        await result(ui,short+joiner.replace(/\r/g,'')+short);
        return ui.download('hcDownload','Arboretum.1_cleaned.html',short+joiner+short);
    }
    if (id==='isolated') {
        const tag = '<img src="/media-blue.png"><a href="./flower">Flower</a><script type="text/plain">Label</script>';
        const hits = () => ui.win.performance.getEntriesByType('resource').filter(e=>e.name.includes('/media-blue.png'));
        paste(fruit+tag);
        await result(ui,short+tag);
        ok(!doc.querySelector('#hcPanel img, #hcPanel script') && !hits().length,'isolation');
        return;
    }
    load(fruit);
    await result(ui,short);
    if (id==='second-visit') {
        load('<span>New</span>');await result(ui,'<span>New</span>');
        load(short,'b.htm');await result(ui,short);ok(name.textContent==='b.htm');
    } else if (id==='remove') {
        click('hcClear');await state(ui,'Ready');
        ok(!input.value && get('hcResultName').textContent==='cleaned.html');
        await result(ui,'');
    } else if (id==='dirty') {
        paste('One ');
        await until(()=>input.value!==fruit);
        ok(get('hcCopy').disabled && get('hcDownload').disabled);
        await result(ui,'One '+short);
    } else if (id==='denied') {
        Object.defineProperty(ui.win.navigator,'clipboard',{ value:undefined, configurable:true });
        doc.execCommand = () => false;
        show(ui,'Result');click('hcCopy');
        const alert=()=>get('hcResultPane').querySelector('[role=alert]');
        await until(alert,'copy');
        ok(get('hcResult').value===short);
        option(ui,'styles');await result(ui,fruit);ok(!alert(),'copy');
    } else if (id==='keys') {
        get('hcSourceTitle').click();
        ok(doc.activeElement===doc.querySelector('#hcSourceEditor .cm-content'),'selection');
        ui.get('hcToggle').focus();
        ok(doc.activeElement===ui.get('hcToggle'),'controls');
        click('hcToggle');
        const input=doc.querySelector('[name=styles]');
        input.focus();ok(doc.activeElement===input,'controls');
        input.click();await result(ui,fruit);
        const switcher = doc.querySelector('[role=tablist]');
        ok(switcher && switcher.querySelector('[role=tab][aria-selected=true]')===get('hcShowSource'),'labels');
        get('hcShowSource').focus();
        for (const [key, pane] of [['End','Result'],['ArrowLeft','Source'],['ArrowRight','Result'],['Home','Source']]) {
            doc.activeElement.dispatchEvent(new ui.win.KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));
            const tab = switcher.querySelector('[role=tab][aria-selected=true]');
            ok(tab===get('hcShow'+pane) && tab===doc.activeElement && tab.tabIndex===0,'selection');
            const shown = doc.getElementById(tab.getAttribute('aria-controls'));
            ok(shown?.offsetHeight && shown.getAttribute('role')==='tabpanel' &&
                shown.getAttribute('aria-labelledby')===tab.id,'controls');
        }
        await result(ui,fruit);
    } else if (id==='to-spanish') {
        option(ui,'styles');await result(ui,fruit);
        // The first translation arrives last. The last selection must still win.
        await until(()=>doc.querySelector('button.language-option[data-lang="ar"]'),'language-menu');
        doc.querySelector('button.language-option[data-lang="ar"]').click();
        await waitSlot(7);
        try {
            await change(ui,'es');
        } finally {
            await release(7);
        }
        const win = doc.defaultView, lang = doc.documentElement;
        await until(()=>win.performance.getEntriesByType('resource').some(entry =>
            entry.responseEnd > 0 && new URL(entry.name).pathname.endsWith('/ar.json')), 'translation');
        await new Promise(resolve=>setTimeout(resolve,350));
        ok(lang.lang==='es' && lang.dir==='ltr' && win.localStorage.getItem('phcode-language')==='es','active-language');
        ok(input.value===fruit && name.textContent==='yard.html' && !doc.querySelector('[name=styles]').checked);
        await result(ui,fruit);
        await ui.download('hcDownload','yard_cleaned.html',fruit);
    } else if (id==='answers') {
        const list=Array.from(doc.querySelectorAll('#faq details'));
        ok(list.length===4);
        for(const entry of list) {
            if (!entry.open) entry.querySelector('summary').click();
            await until(()=>entry.open && entry.querySelector('p').offsetHeight>0,'controls');
        }
        await result(ui,short);
    } else throw Error('controls');
}
