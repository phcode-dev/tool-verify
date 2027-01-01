import {ensure,waitFor,pause,visible,sides,other,click,selected,current,toggle,draft,rows,scroller,
    editor,focusPath,result,copy,clipboard,clear,checkReport,reportRows,checkWidth,text,masked,holdOperation} from './controls.js';
import {pick,paste,compare,submit,earlyPair,earlyDraft} from './entry.js';
import {change,selectedResult,terrain} from './locales.js';
import {frenchBundle} from './plan.js';

const pair=[
    '{"cover":"sand","knots":19,"shade":{"hue":"indigo"},"dock":null}',
    '{"shade":{"hue":"amber"},"knots":23,"dock":null,"pennant":true}'
];
const counts='1 added, 1 removed, 2 changed';
const lines=['- /cover: "sand"','~ /knots: 19 -> 23','~ /shade/hue: "indigo" -> "amber"','+ /pennant: true'];
const one='0 added, 0 removed, 1 changed';

async function matrix(ui,item) {
    await compare(ui,...pair,item.first,item.via);
    const pointer=selected(ui);
    ensure(['/cover','/knots','/shade/hue','/pennant'].includes(pointer),'preview');
    await toggle(ui,item.highlight);
    checkReport(ui,await copy(ui),counts,lines);
    ensure(selected(ui)===pointer && ui.c('Highlight').checked===item.highlight,'selection');
    ensure(sides.every((s,i)=>JSON.parse(draft(ui,s)).knots===(i===0?19:23)),'sync');
}

async function manual(ui) {
    const attempts=clipboard(ui,true);
    await compare(ui,...pair);
    const before=sides.map(s=>draft(ui,s));
    click(ui,'CopyBtn');
    const field=ui.c('Report');
    await waitFor(()=>visible(field) && field.value,'copy');
    ensure(attempts.modern && attempts.legacy && masked(field) && field.readOnly &&
        field.selectionStart===0 && field.selectionEnd===field.value.length,'copy');
    reportRows(field.value,counts,lines);
    const english=field.value;
    await change(ui,'fr');
    const [title,...body]=field.value.split('\n');
    ensure(visible(field) && title==='Différences JSON : 1 ajouts, 1 suppressions, 2 modifications' &&
        body.join('\n')===english.split('\n').slice(1).join('\n'),'copy');
    field.setSelectionRange(1,6);
    ensure(field.selectionStart===1 && field.selectionEnd===6 &&
        sides.every((s,i)=>draft(ui,s)===before[i]),'selection');
    await clear(ui);
    ensure(field.value==='','reset');
}

function undo(ui,side) {
    const area=editor(ui,side);
    area.focus({preventScroll:true});
    const mac=/Mac|iPad|iPhone/.test(ui.win.navigator.platform);
    area.dispatchEvent(new ui.win.KeyboardEvent('keydown',{key:'z',code:'KeyZ',keyCode:90,
        ctrlKey:!mac,metaKey:mac,bubbles:true,cancelable:true}));
}

async function invalid(ui,side,duplicate) {
    const bad=duplicate?'{"lane":7,"la\\u006ee":8}':'{\n  "lane": 7,\n  "extra": ]\n}';
    paste(ui,side,bad);
    paste(ui,other(side),'{"lane":7}');
    click(ui,'CompareBtn');
    const err=ui.c('Error');
    await waitFor(()=>visible(err) && text(err),'recovery');
    const message=text(err).toLowerCase();
    ensure(message.includes(side.toLowerCase()) && (duplicate ? message.includes('duplicate') :
        /line\s+3\b/.test(message) && /column\s+\d+/.test(message)),'recovery');
    ensure(!visible(ui.c('DiffBar')) && !visible(ui.c('Equal')) && draft(ui,side)===bad,'preview');
    pick(ui,side,'{"lane":9}');
    await result(ui);
    await focusPath(ui,'/lane');
}

async function semantics(ui,group) {
    switch (group) {
        case 'same':
            await submit(ui,'{"base":-0,"depth":12.50e-2,"tag":"g\\u006fm","arc":{"b":3,"a":4}}',
                '  { "arc": {"a": 4, "b": 3}, "tag": "gom", "depth": 0.125, "base":0.0 }');
            await waitFor(()=>visible(ui.c('Equal')),'preview');
            ensure(!visible(ui.c('DiffBar')) && !text(ui.c('Error')),'preview');
            return clear(ui);
        case 'exact':
            await compare(ui,'{"r":15564440312192400121,"s":0.1000000000000000001,"t":75e90}',
                '{"t":7.50e91,"r":15564440312192400122,"s":0.1000000000000000002}');
            return checkReport(ui,await copy(ui),'0 added, 0 removed, 2 changed',[
                '~ /r: 15564440312192400121 -> 15564440312192400122',
                '~ /s: 0.1000000000000000001 -> 0.1000000000000000002'
            ]);
        case 'scalar':
            await compare(ui,'false','"false"');
            ensure((await copy(ui)).includes('false -> "false"') &&
                draft(ui,'Original')==='false' && draft(ui,'Changed')==='"false"','copy');
            return;
        case 'array':
            await compare(ui,'[3,5,11]','[7,3,5,11]');
            return checkReport(ui,await copy(ui),'1 added, 0 removed, 3 changed',[
                '~ /0: 3 -> 7','~ /1: 5 -> 3','~ /2: 11 -> 5','+ /3: 11'
            ]);
        case 'missing':
            await compare(ui,'{"left":null,"stay":null}','{"right":null,"stay":null}');
            return checkReport(ui,await copy(ui),'1 added, 1 removed, 0 changed',['- /left: null','+ /right: null']);
        case 'types': {
            await compare(ui,'{"north":14,"south":true}','{"north":"14","south":1}');
            const report=await copy(ui);
            ensure(report.includes('/north: 14 -> "14"') && report.includes('/south: true -> 1'),'copy');
            return;
        }
        case 'escape':
            await compare(ui,'{"s~t/u":1,"s~t":{"u":5},"__proto__":3}',
                '{"s~t/u":4,"s~t":{"u":7},"__proto__":8}');
            return checkReport(ui,await copy(ui),'0 added, 0 removed, 3 changed',[
                '~ /s~0t~1u: 1 -> 4','~ /s~0t/u: 5 -> 7','~ /__proto__: 3 -> 8'
            ]);
        default: ensure(false,'controls');
    }
}

// Relative offsets allow both a stacked phone layout and two columns.
// A row must itself be visible. Matching offscreen estimates cannot pass.
function aligned(ui,key) {
    const offsets=[];
    for (const side of sides) {
        const line=current(ui,side);
        if (!visible(line) || !line.textContent.includes('"'+key+'"')) return false;
        const box=scroller(ui,side).getBoundingClientRect(), row=line.getBoundingClientRect();
        if (row.top<box.top-2 || row.bottom>box.bottom+2) return false;
        offsets.push(row.top-box.top);
    }
    return Math.abs(offsets[0]-offsets[1])<=3;
}
async function at(ui,key) {
    await focusPath(ui,'/'+key);
    await waitFor(()=>aligned(ui,key),'alignment');
    await pause(90);
    ensure(aligned(ui,key),'alignment');
}
async function markers(ui) {
    const profile=plain=>JSON.stringify({...JSON.parse(plain),trail:stones(60)});
    await compare(ui,...terrain.map(profile));
    click(ui,'Next');
    await at(ui,'peak');
    const changes=['~ /base: 14 -> 26','~ /peak: 31 -> 73','~ /ridge: 45 -> 53'];
    const heading='0 added, 0 removed, 3 changed';
    checkReport(ui,await copy(ui),heading,changes);
    const left=scroller(ui,'Original'),right=scroller(ui,'Changed');
    // Let the pending difference navigation position the editors before
    // simulating a separate scroll. A timer can expire before the first paint.
    await new Promise(done=>ui.win.requestAnimationFrame(()=>ui.win.requestAnimationFrame(()=>done())));
    ensure(selected(ui)==='/peak' && aligned(ui,'peak'),'alignment');
    left.scrollTop=100;
    await waitFor(()=>Math.abs(left.scrollTop-100)<3 && Math.abs(right.scrollTop-100)<3,'sync');
    await toggle(ui,false);
    await pause(90);
    const fixed=right.scrollTop;
    left.scrollTop=260;
    await pause(120);
    ensure(selected(ui)==='/peak' && Math.abs(right.scrollTop-fixed)<2 && left.scrollTop>250,'sync');
    checkReport(ui,await copy(ui),heading,changes);
    await toggle(ui,true);
    await at(ui,'peak');
    checkReport(ui,await copy(ui),heading,changes);
    await toggle(ui,false);
    await change(ui,'de');
    ensure(!ui.c('Highlight').checked && selected(ui)==='/peak','sync');
    await toggle(ui,true);
    await at(ui,'peak');
    click(ui,'Prev');
    await at(ui,'base');
    const ridge=rows(ui,'Changed').find(line=>line.textContent.includes('"ridge"'));
    ensure(visible(ridge),'layer');
    const pos=ridge.getBoundingClientRect();
    ridge.dispatchEvent(new ui.win.MouseEvent('click',{bubbles:true,cancelable:true,
        clientX:pos.left+18,clientY:pos.top+pos.height/2}));
    await at(ui,'ridge');
    click(ui,'Prev');
    await at(ui,'peak');
    ensure(sides.every((s,i)=>current(ui,s).textContent.includes(i===0?'31':'73')),'sync');
    // Restore the current change even if a pane was scrolled just before
    // highlighting returned and its native notification is still pending.
    await toggle(ui,false);
    right.scrollTop=right.clientHeight;
    ensure(right.scrollTop>100,'sync');
    click(ui,'Highlight');
    await at(ui,'peak');
}

const stones=n=>Array.from({length:n},(_,i)=>i+107);
async function offscreen(ui) {
    const documentFor=n=>JSON.stringify({start:n,up:stones(210),bridge:n,down:stones(192),finish:n});
    await compare(ui,documentFor(37),documentFor(51));
    await at(ui,'start');
    click(ui,'Next');
    await at(ui,'bridge');
    const a=scroller(ui,'Original'), b=scroller(ui,'Changed');
    ensure(a.scrollTop>2*a.clientHeight && b.scrollTop>2*b.clientHeight,'alignment');
    const start=b.scrollTop;
    a.scrollTop+=65;
    await waitFor(()=>Math.abs(a.scrollTop-b.scrollTop)<3 && b.scrollTop>start+40,'sync');
    await toggle(ui,false);
    await pause(100);
    const frozen=b.scrollTop;
    a.scrollTop=0;
    await pause(120);
    ensure(a.scrollTop<2 && Math.abs(b.scrollTop-frozen)<2,'sync');
    b.scrollTop=b.scrollHeight;
    await pause(120);
    ensure(a.scrollTop<2 && b.scrollTop>frozen+100 && selected(ui)==='/bridge','sync');
    await toggle(ui,true);
    await at(ui,'bridge');
    click(ui,'Next');
    await at(ui,'finish');
    click(ui,'Prev');
    await at(ui,'bridge');
}
// On a phone both editors can be below the fold. Verify navigation within
// each pane first. Then expose the pair using only the surrounding page.
// A virtualized row need not exist until its editor is in view.
// A mobile keyboard can leave only the top of the test frame on screen.
// Reveal its lower edge in the host document without moving the tool page
// or either editor. Offscreen navigation inside the tool is still required.
function showFrame(ui,available=window.innerHeight) {
    const {height,bottom}=ui.frame.getBoundingClientRect();
    const visible=Math.min(height,available);
    // Scroll only the distance to expose the bottom edge. Safari can accept
    // an unclamped offset while its keyboard resizes the outer viewport.
    // Moving the whole frame above the viewport suspends its animation frames.
    if (bottom>available || bottom<visible) {
        window.scrollTo({top:Math.max(0,window.scrollY+bottom-visible),behavior:'instant'});
    }
}

async function checkLanding(ui) {
    showFrame(ui);
    await focusPath(ui,'/landing');
    const panes=sides.map(s=>scroller(ui,s));
    const moved=()=>panes.every(p=>p.scrollTop>2*p.clientHeight) &&
        Math.abs(panes[0].scrollTop-panes[1].scrollTop)<=3;
    try {
        await waitFor(moved,'navigation');
    } catch (error) {
        // Distinguish a difference in scroll offsets from a missed jump.
        if (panes.every(p=>p.scrollTop>2*p.clientHeight)) ensure(false,'sync');
        if (panes.some(p=>p.scrollTop>2*p.clientHeight)) ensure(false,'alignment');
        throw error;
    }
    // A virtual editor may still be estimating the lines below the fold.
    // Measure the selected row's center when it has already been rendered.
    await new Promise(done=>ui.win.requestAnimationFrame(()=>ui.win.requestAnimationFrame(()=>done())));
    const capture=()=>panes.map((pane,i)=>{
        const line=current(ui,sides[i]);
        const rect=visible(line) && line.textContent.includes('"landing"') && line.getBoundingClientRect();
        return {top:pane.scrollTop,height:pane.scrollHeight,
            center:rect ? (rect.top+rect.bottom)/2-pane.getBoundingClientRect().top : null};
    });
    const before=capture();
    const top=Math.min(...panes.map(p=>p.getBoundingClientRect().top));
    const bottom=Math.max(...panes.map(p=>p.getBoundingClientRect().bottom));
    if (top<0 || bottom>ui.win.innerHeight) {
        ui.win.scrollTo({top:ui.win.scrollY+(top+bottom-ui.win.innerHeight)/2,behavior:'instant'});
    }
    await at(ui,'landing');
    ensure(moved(),'sync');
    const now=capture();
    for (const [i,side] of sides.entries()) {
        const row=current(ui,side).getBoundingClientRect();
        ensure(row.top>=-1 && row.bottom<=ui.win.innerHeight+1,'bounds');
        const start=before[i], end=now[i];
        // Unchanged layout must keep its original pixel offset. After a
        // remeasurement, require the same visible point in the same row.
        if (start.height===end.height || start.center===null) {
            ensure(Math.abs(end.top-start.top)<=3,'sync');
        } else {
            ensure(end.center!==null && Math.abs(end.center-start.center)<=3,'layout');
        }
    }
}

async function gap(ui,group) {
    const large={steps:stones(146)};
    const small=group==='multiline'?{steps:'easy'}:{};
    const add=group!=='remove-gap';
    const side=add?'Changed':'Original';
    const sheet=(block,depth)=>JSON.stringify({trip:block,landing:depth,padding:stones(21)});
    if (group==='immediate') {
        // Exercise the first available navigation before the deferred layout.
        const observer=new ui.win.MutationObserver(()=>{
            if (ui.c('DiffBar').hidden) return;
            observer.disconnect();
            click(ui,'Next');
        });
        observer.observe(ui.c('DiffBar'),{attributes:true,attributeFilter:['hidden']});
        try {
            await submit(ui,sheet(large,39),sheet(small,48));
            await checkLanding(ui);
        } finally { observer.disconnect(); }
        return;
    }
    await compare(ui,sheet(add?small:large,39),sheet(add?large:small,48));
    await focusPath(ui,'/trip/steps');
    await waitFor(()=>visible(current(ui,side)) && visible(current(ui,other(side))),'layer');
    if (group!=='multiline') ensure(!!ui.c(other(side)+'Code').querySelector('.cm-cmp-current-gap'),'layer');
    click(ui,'Next');
    await checkLanding(ui);
    click(ui,'Prev');
    await focusPath(ui,'/trip/steps');
    click(ui,'Next');
    await checkLanding(ui);
}
// Jump past a long insertion, change row metrics, then deliberately read elsewhere.
async function reflow(ui) {
    const sheet=(map,value)=>JSON.stringify({map,station:value,tail:stones(30)});
    const size=ui.doc.createElement('style');
    size.textContent='.cm-editor{font-size:9px!important}';
    ui.doc.head.append(size);
    await compare(ui,sheet({},27),sheet({points:stones(152)},28));
    await focusPath(ui,'/map/points');
    ui.win.scrollTo({top:0,behavior:'instant'});
    click(ui,'Next');
    await focusPath(ui,'/station');
    const panes=sides.map(side=>scroller(ui,side));
    await waitFor(()=>panes.every(box=>box.scrollTop>3*box.clientHeight),'alignment');
    const compact=panes[0].scrollHeight;
    size.textContent='';
    const middle=(panes[0].getBoundingClientRect().top+panes[1].getBoundingClientRect().bottom)/2;
    // Target the absolute document position. A relative scroll can land twice as far
    // down in a mobile iframe while the previous scroll is still settling.
    ui.win.scrollTo({top:ui.win.scrollY+middle-ui.win.innerHeight/2,behavior:'instant'});
    const inside=()=>panes.every(box=>{
        const rect=box.getBoundingClientRect();
        return rect.top>=-1 && rect.bottom<=ui.win.innerHeight+1;
    });
    ui.frame.width=391;
    await waitFor(()=>inside() && panes[0].scrollHeight>compact*1.4,'alignment');
    await at(ui,'station');
    const reading=()=>panes.every(box=>box.scrollTop<2);
    ensure(panes.every(box=>box.scrollTop>box.clientHeight),'alignment');
    // Grow the content without changing the line metrics or clamping either scrollbar.
    const start=panes[1].scrollHeight;
    const observe=new ui.win.ResizeObserver(()=>{
        if (panes[1].scrollHeight===start) return;
        observe.disconnect();
        panes[1].scrollTop=0;
    });
    observe.observe(panes[1].querySelector('.cm-content'));
    size.textContent='.cm-content{min-height:'+(start+300)+'px!important}';
    try {
        await waitFor(()=>panes[1].scrollHeight!==start && reading(),'alignment');
        await pause(130);
        ensure(reading(),'alignment');
    } finally {
        observe.disconnect();
    }
    size.textContent='';
    click(ui,'Prev');
    await focusPath(ui,'/map/points');
    click(ui,'Next');
    await at(ui,'station');
    panes[0].scrollTop=0;
    await waitFor(reading,'alignment');
    size.textContent='.cm-editor{font-size:10px!important}';
    ui.frame.width=390;
    await waitFor(()=>panes[0].scrollHeight<compact*1.3,'alignment');
    await pause(110);
    ensure(inside() && reading(),'alignment');
    await focusPath(ui,'/station');
}

async function adjacent(ui) {
    const origin='{"shore":true}';
    const extra='{"shore":true,"hill":7,"bay":{"boat":1},"cove":12}';
    for (const side of sides) {
        const items=side==='Original'?[extra,origin]:[origin,extra];
        await compare(ui,...items);
        for (const [path,lines] of [['/hill',1],['/bay',3],['/cove',1]]) {
            if (path!=='/hill') click(ui,'Next');
            await focusPath(ui,path);
            await waitFor(()=>{
                const blank=current(ui,other(side));
                const selected=ui.c(side+'Code').querySelectorAll('.cm-cmp-current');
                if (!visible(blank) || !blank.classList.contains('cm-cmp-current-gap') || selected.length!==lines) return false;
                const first=selected[0].getBoundingClientRect(), last=selected[lines-1].getBoundingClientRect();
                const spacer=blank.getBoundingClientRect();
                const inset=first.top-scroller(ui,side).getBoundingClientRect().top;
                return Math.abs(spacer.top-scroller(ui,other(side)).getBoundingClientRect().top-inset)<=1 &&
                    Math.abs(spacer.height-(last.bottom-first.top))<=1;
            },'alignment');
        }
        await clear(ui);
    }
}
async function rotate(ui) {
    const long='sundial / '.repeat(65);
    const page=n=>JSON.stringify({caption:long+n,trail:stones(78),cairn:n,ending:stones(39)});
    await compare(ui,page(18),page(29));
    // The keyboard can resize the visible viewport after the first scroll.
    // Keep the host aligned while the editor layout changes inside the frame.
    const viewport=window.visualViewport;
    const reveal=()=>showFrame(ui,viewport?.height || window.innerHeight);
    window.addEventListener('resize',reveal);
    viewport?.addEventListener('resize',reveal);
    try {
        reveal();
        await checkRotation(ui,reveal);
    } finally {
        window.removeEventListener('resize',reveal);
        viewport?.removeEventListener('resize',reveal);
    }
}
async function checkRotation(ui,reveal) {
    await at(ui,'caption');
    click(ui,'Next');
    await at(ui,'cairn');
    for (const width of [320,922,360]) {
        ui.frame.width=width;
        await waitFor(()=>ui.win.innerWidth===width,'layout');
        await pause(140);
        checkWidth(ui);
        reveal();
        await at(ui,'cairn');
    }
    click(ui,'Prev');
    await at(ui,'caption');
    const pane=scroller(ui,'Changed');
    ensure(pane.scrollWidth>pane.clientWidth+100,'wrapping');
    pane.scrollLeft=120;
    await waitFor(()=>pane.scrollLeft>40,'wrapping');
    checkWidth(ui);
}

const slow='{"tide":"ebb"}', fresh='{"tide":"rise"}', fixed='{"tide":"still"}';
async function pendingRead(ui,group) {
    pick(ui,'Changed',fixed);
    await waitFor(()=>draft(ui,'Changed')===fixed,'selection');
    const gate=holdOperation(ui,'file');
    try {
        pick(ui,'Original',slow,'file','slow.json');
        await gate.wait();
        if (group==='clear-read') {
            await clear(ui);
            paste(ui,'Original',earlyDraft);
        } else if (group==='replacement') {
            pick(ui,'Original',fresh,'file','now.json');
            await result(ui);
        } else {
            await change(ui,'es');
            ensure(draft(ui,'Changed')===fixed,'sync');
        }
    } finally { gate.release(); }
    await pause(180);
    if (group==='clear-read') {
        ensure(draft(ui,'Original')===earlyDraft && draft(ui,'Changed')==='' &&
            !visible(ui.c('DiffBar')) && !text(ui.c('Error')),'reset');
        return;
    }
    await result(ui);
    await focusPath(ui,'/tide');
    const expected=group==='replacement'?fresh:slow;
    ensure(JSON.parse(draft(ui,'Original')).tide===JSON.parse(expected).tide &&
        JSON.parse(draft(ui,'Changed')).tide==='still','sync');
    if (group==='replacement') checkReport(ui,await copy(ui),one,['~ /tide: "rise" -> "still"']);
}
async function activeComparison(ui) {
    const gate=holdOperation(ui,'worker');
    try {
        await submit(ui,...terrain);
        await gate.wait();
        await change(ui,'fr');
    } finally { gate.release(); }
    await result(ui);
    await at(ui,'base');
    click(ui,'Next');
    await at(ui,'peak');
    ensure(sides.every((s,i)=>JSON.parse(draft(ui,s)).peak===JSON.parse(terrain[i]).peak),'sync');
}

// Observe only the synthetic canaries. Never copy a browser request or
// storage value into the test result. The page runs on the runner's loopback.
async function privacy(ui) {
    const {win,doc,c}=ui;
    const secret='dune71r64', filename='cove62n17';
    const contains=value=>typeof value==='string' && (value.includes(secret)||value.includes(filename));
    let leaked=false;
    function watch(object,key) {
        const original=object?.[key];
        if (typeof original!=='function') return;
        object[key]=function(...args) {
            for (const arg of args) {
                let sample=arg;
                if (arg instanceof win.Request) sample=arg.url;
                else if (arg instanceof win.FormData) sample=Array.from(arg.values(),v=>v.name||v);
                else if (arg instanceof win.File) sample=arg.name;
                if (contains(sample) || contains(JSON.stringify(sample))) leaked=true;
            }
            return original.apply(this,args);
        };
    }
    for (const [target,method] of [[win,'fetch'],[win.navigator,'sendBeacon'],
        [win.XMLHttpRequest.prototype,'open'],[win.XMLHttpRequest.prototype,'send'],
        [win.Storage.prototype,'setItem'],[win.IDBObjectStore?.prototype,'add'],[win.IDBObjectStore?.prototype,'put']]) {
        watch(target,method);
    }
    const keys=['Original','Changed','OriginalFile','ChangedFile','OriginalEditor','ChangedEditor',
        'Error','Position','Summary','Pointer','Kind','Report'];
    ensure(keys.every(name=>masked(c(name))),'layer');
    const value=n=>JSON.stringify({[secret]:n});
    pick(ui,'Original',value(17),'file',filename+'.json');
    await waitFor(()=>draft(ui,'Original')===value(17),'selection');
    pick(ui,'Changed',value(29),'drop');
    await result(ui);
    ensure((await copy(ui)).includes('/'+secret+': 17 -> 29'),'copy');
    await waitFor(()=>visible(c('Handoff')),'preview');
    const link=c('PhoenixLink');
    ensure(link.href==='https://web.phcode.dev/' && link.target==='_blank' && link.relList.contains('noopener') &&
        !contains(c('PhoenixDownload').href),'navigation');
    await clear(ui);
    await pause(100);
    const records=[win.location.href,doc.cookie,JSON.stringify(win.dataLayer||[]),
        JSON.stringify(win.localStorage),JSON.stringify(win.sessionStorage),
        ...win.performance.getEntriesByType('resource').map(item=>item.name)];
    ensure(!leaked && !records.some(contains),'events');
}

async function help(ui) {
    for (const selector of ['.tool-guide','.tool-faq']) {
        const area=ui.doc.querySelector(selector);
        const details=Array.from(area.querySelectorAll('details'));
        const control=area.querySelector('.tool-accordion-toggle');
        ensure(details.length>=2 && visible(control) && control.getAttribute('aria-label'),'labels');
        const first=details[0],was=first.open;
        first.querySelector('summary').click();
        await waitFor(()=>first.open!==was,'controls');
        first.querySelector('summary').click();
        if (details.some(node=>node.open)) {
            for (const node of details) if (node.open) node.querySelector('summary').click();
        }
        control.click();
        await waitFor(()=>details.every(node=>node.open && visible(node.querySelector('p'))),'controls');
        ensure(details.every(node=>text(node.querySelector('summary')) && text(node.querySelector('p'))),'labels');
        control.click();
        await waitFor(()=>details.every(node=>!node.open),'controls');
    }
    checkWidth(ui);
}
export async function exercise(ui,item) {
    const {group}=item, {c}=ui;
    switch (group) {
        case 'early-locale': {
            const response=await fetch(frenchBundle);
            ensure(response.ok,'translation');
            const {strings}=await response.json();
            const expected=strings.JSON_COMPARE_SUMMARY.replace('{0}','0').replace('{1}','0').replace('{2}','1');
            await waitFor(()=>c('Summary').textContent===expected &&
                c('Status').textContent===strings.JSON_COMPARE_STATUS_ONE,'translation');
            ensure(selected(ui)==='/north' && !c('CopyBtn').disabled,'selection');
            const resources=ui.win.performance.getEntriesByType('resource');
            ensure(!resources.some(r=>/^\/strings\/translated\/(?!languages\.)[a-z-]+\.json$/i.test(new URL(r.name).pathname)),'translation');
            return;
        }
        case 'startup':
            // The delayed startup probe already exercised the disabled controls.
            ensure(['CompareBtn','ExampleBtn','ClearBtn'].every(key=>!c(key).disabled),'controls');
            click(ui,'ExampleBtn');
            await result(ui);
            return clear(ui);
        case 'reselect': {
            const docs=await selectedResult(ui);
            for (const on of [false,true]) {
                await toggle(ui,on);
                ensure(selected(ui)==='/peak' && sides.every((side,i)=>draft(ui,side)===docs[i]),'sync');
                checkReport(ui,await copy(ui),'0 added, 0 removed, 3 changed',
                    ['~ /base: 14 -> 26','~ /peak: 31 -> 73','~ /ridge: 45 -> 53']);
            }
            click(ui,'Next');
            return at(ui,'ridge');
        }
        case 'native':
            ensure(sides.every(side=>editor(ui,side)===c(side)),'controls');
            await compare(ui,...pair);
            checkReport(ui,await copy(ui),counts,lines);
            return clear(ui);
        case 'early': {
            const second=other(item.first);
            await waitFor(()=>draft(ui,item.first)===earlyPair[item.first],'selection');
            ensure(!draft(ui,second) && !visible(c('DiffBar')),'initial');
            pick(ui,second,earlyPair[second]);
            await result(ui);
            checkReport(ui,await copy(ui),one,['~ /trace: "north" -> "south"']);
            if (!item.drop) return;

            // Dropping onto an editable code surface must preserve its draft on rejection.
            const before=sides.map(s=>draft(ui,s));
            pick(ui,item.first,new Uint8Array([0xff]),'editor','broken.json');
            await waitFor(()=>visible(c('Error')) && text(c('Error')),'recovery');
            ensure(sides.every((side,i)=>draft(ui,side)===before[i]),'selection');
            pick(ui,item.first,'{"trace":"east"}','editor','update.json');
            await waitFor(()=>!visible(c('Error')) && draft(ui,item.first).includes('"east"'),'recovery');
            await result(ui);
            ensure(draft(ui,second)===before[sides.indexOf(second)],'sync');
            const change=item.first==='Original'?'"east" -> "south"':'"north" -> "east"';
            checkReport(ui,await copy(ui),one,['~ /trace: '+change]);
            return;
        }
        case 'supersede':
            await pause(160);
            ensure(draft(ui,'Original')===earlyDraft && !draft(ui,'Changed'),'sync');
            return clear(ui);
        case 'fallback':
            await compare(ui,...pair);
            ensure(ui.refusals>0,'events');
            return checkReport(ui,await copy(ui),counts,lines);
        case 'report': return matrix(ui,item);
        case 'example':
            ensure(!visible(c('DiffBar')) && !visible(c('Handoff')) && !visible(c('Report')),'initial');
            click(ui,'ExampleBtn');
            await result(ui);
            ensure(!visible(c('Handoff')) && sides.every(side=>draft(ui,side)),'initial');
            ensure((await copy(ui)).startsWith('JSON differences:'),'copy');
            return clear(ui);
        case 'manual': return manual(ui);
        case 'adjacent': return adjacent(ui);
        case 'undo':
            paste(ui,'Original','32');
            undo(ui,'Original');
            await waitFor(()=>draft(ui,'Original')==='','controls');
            await compare(ui,...terrain);
            await clear(ui);
            for (const side of sides) undo(ui,side);
            await pause(100);
            ensure(sides.every(s=>!draft(ui,s)) && !visible(c('DiffBar')),'reset');
            return;
        case 'invalid-left': return invalid(ui,'Original',false);
        case 'invalid-right': return invalid(ui,'Changed',false);
        case 'duplicate': return invalid(ui,'Changed',true);
        case 'markers': return markers(ui);
        case 'offscreen': return offscreen(ui);
        case 'multiline': {
            const long='river'.repeat(625);
            await compare(ui,JSON.stringify({river:long}),JSON.stringify({river:long+'!'}));
            checkReport(ui,await copy(ui),one,['~ /river: "'+long+'" -> "'+long+'!"']);
            await clear(ui);
            return gap(ui,group);
        }
        case 'remeasure': return reflow(ui);
        case 'add-gap': case 'remove-gap': case 'immediate': return gap(ui,group);
        case 'rotate': return rotate(ui);
        case 'one-draft': case 'two-drafts': {
            const second=group==='one-draft'?'':'[ 43,\n  {"leaf": ';
            paste(ui,'Original',earlyDraft);
            if (second) paste(ui,'Changed',second);
            for (const locale of ['es','ar']) {
                await change(ui,locale);
                ensure(draft(ui,'Original')===earlyDraft && draft(ui,'Changed')===second &&
                    !visible(c('DiffBar')),'sync');
            }
            if (second) {
                await change(ui,'en');
                await clear(ui);
                const docs=await selectedResult(ui);
                await change(ui,'fr');
                await focusPath(ui,'/peak');
                ensure(sides.every((s,i)=>draft(ui,s)===docs[i]),'sync');
                await clear(ui);
            }
            return;
        }
        case 'active-read': case 'replacement': case 'clear-read': return pendingRead(ui,group);
        case 'active-comparison': return activeComparison(ui);
        case 'privacy': return privacy(ui);
        case 'help': return help(ui);
        case 'direct': return direct(ui,item.width);
        case 'empty': return empty(ui);
        case 'identity': return identity(ui);
        case 'versions': return versions(ui);
        case 'manual-input': return manualInput(ui);
        case 'rtl': {
            await selectedResult(ui);
            await change(ui,'ar');
            ensure(ui.doc.documentElement.dir==='rtl','layout');
            await at(ui,'peak');
            click(ui,'Prev');
            return at(ui,'base');
        }
        default: return semantics(ui,group);
    }
}

async function empty(ui) {
    const {c}=ui;
    ensure(!visible(c('Equal')) && !visible(c('DiffBar')) && !text(c('Error')) &&
        !visible(c('Handoff')) && !visible(c('Report')),'initial');
    for (const side of sides) {
        const area=editor(ui,side);
        ensure(!draft(ui,side) && area.isContentEditable && visible(area),'initial');
        area.focus({preventScroll:true});
        ensure(ui.doc.activeElement===area,'controls');
    }
    paste(ui,'Changed','{"wind":18}');
    ensure(!draft(ui,'Original') && draft(ui,'Changed')==='{"wind":18}' &&
        !visible(c('DiffBar')) && !text(c('Error')),'sync');
    paste(ui,'Original','{"wind":22}');
    click(ui,'CompareBtn');
    await result(ui);
    checkReport(ui,await copy(ui),one,['~ /wind: 22 -> 18']);
}

function identity(ui) {
    const {doc,c}=ui;
    ensure(doc.querySelectorAll('main h1').length===1 && /JSON Compare/i.test(text(doc.querySelector('main h1'))) &&
        /JSON Compare/i.test(doc.title) && doc.querySelectorAll('link[rel=canonical]').length===1 &&
        doc.querySelector('link[rel=canonical]').href==='https://phcode.dev/tools/json-compare.html','page-language');
    ensure(doc.querySelectorAll('main .tool-sr-live[aria-live="polite"]').length===1 &&
        c('Status').getAttribute('role')==='status' && c('Error').getAttribute('role')==='alert','labels');
    const links=Array.from(doc.querySelectorAll('.related-tools a'));
    for (const path of ['json-formatter.html','json-to-csv.html','csv-to-json.html','']) {
        ensure(links.some(link=>visible(link) && text(link) && link.pathname==='/tools/'+path &&
            link.origin===ui.win.location.origin),'navigation');
    }
}

async function versions(ui) {
    const reference='{"gates":8,"beacon":"west"}';
    await compare(ui,reference,'{"gates":12,"beacon":"west"}','Original','file');
    checkReport(ui,await copy(ui),one,['~ /gates: 8 -> 12']);
    const original=draft(ui,'Original');
    pick(ui,'Changed','{"beacon":"north","path":44}','file','revision.json');
    await waitFor(()=>text(ui.c('Summary')).includes('1 added'),'preview');
    await result(ui);
    checkReport(ui,await copy(ui),'1 added, 1 removed, 1 changed',
        ['- /gates: 8','+ /path: 44','~ /beacon: "west" -> "north"']);
    ensure(draft(ui,'Original')===original && JSON.parse(draft(ui,'Changed')).path===44,'sync');
}

async function manualInput(ui) {
    clipboard(ui,true);
    await compare(ui,...terrain);
    click(ui,'CopyBtn');
    const field=ui.c('Report');
    await waitFor(()=>visible(field) && field.value,'copy');
    pick(ui,'Changed','{"base":14,"peak":31,"ridge":999}');
    await waitFor(()=>selected(ui)==='/ridge' && !visible(field),'selection');
    ensure(!field.value,'reset');
    click(ui,'CopyBtn');
    await waitFor(()=>visible(field) && field.value,'copy');
    reportRows(field.value,one,['~ /ridge: 45 -> 999']);
}

async function direct(ui,width) {
    await selectedResult(ui);
    await at(ui,'peak');
    checkWidth(ui);
    await clear(ui);
    click(ui,'ExampleBtn');
    await result(ui);
    await ui.doc.fonts.ready;
    ensure(ui.win.innerWidth===width,'bounds');
    for (const side of sides) {
        const box=scroller(ui,side).getBoundingClientRect();
        ensure(box.left>=-1 && box.right<=width+1 && box.width>=120 && box.height>=80 &&
            draft(ui,side),'bounds');
    }
    for (const name of ['OpenOriginal','OpenChanged','CompareBtn','ClearBtn','ExampleBtn','Prev','Next','CopyBtn']) {
        const button=ui.c(name), box=button.getBoundingClientRect();
        const min=width<=390 ? 44 : 24;
        ensure(visible(button) && (text(button)||button.getAttribute('aria-label')) &&
            box.left>=-1 && box.right<=width+1 && box.width>=min-0.5 && box.height>=min-0.5,'bounds');
    }
    ensure(visible(ui.c('Highlight')) && ui.c('Highlight').labels.length,'labels');
    checkWidth(ui);
    await clear(ui);
}
