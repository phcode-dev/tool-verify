import { until, good } from './controls.js';
import { open, first, example } from './entry.js';
import { languages, tour } from './locales.js';

function monitor(ui, writeText) {
    Object.defineProperty(ui.win.navigator, 'clipboard', {configurable:true, value:writeText ? {writeText} : undefined});
    ui.doc.execCommand = () => false;
}
function same(ui, declaration) {
    const ref = ui.doc.createElement('div');
    ref.style.cssText = declaration;
    good(ui.out() === declaration, 'sync');
    good(ref.style.backgroundImage && ui.get('Preview').style.backgroundImage === ref.style.backgroundImage,'preview');
}
async function variety(ui, {style,count,fade,send}) {
    const { get,enter,input,press } = ui;
    let setup = 'linear-gradient(275deg';
    if (style === 'angle') enter(get('Angle'),275);
    else {
        press('Radial');
        enter(get('Shape'),style);
        enter(get('X'),83);
        enter(get('Y'),12);
        setup = 'radial-gradient('+style+' at 83% 12%';
    }
    if (count === 2) press(input(3,'remove'));
    if (count === 5) { press('Add'); press('Add'); }
    const stops = ['#FF5500','#274488','#EEEE77','#110033','#33BBBB'];
    const locations = [4,96,63,28,40];
    for (let n=1;n<=count;n++) {
        enter(input(n,'hex'),stops[n-1]);
        enter(input(n,'at'),locations[n-1]);
    }
    if (fade) enter(input(1,'opacity'),0);
    const data = [fade ? '#FF550000 4%' : '#FF5500 4%'];
    if (count===5) data.push('#110033 28%','#33BBBB 40%');
    if (count>=3) data.push('#EEEE77 63%');
    data.push('#274488 96%');
    const css = 'background-image: '+setup+', '+data.join(', ')+');';
    same(ui,css);
    if (send) return example(ui,css);
    let received;
    monitor(ui, async value => { received = value; });
    press('Copy');
    await until(() => get('Status').dataset.state === 'success','clipboard');
    good(received===css,'clipboard');
}

function drag(ui, outside) {
    const {get,input,win} = ui;
    const handle = get('Handle2');
    const width = get('Rail').getBoundingClientRect().width;
    let captured;
    handle.setPointerCapture = id => { captured = id; };
    const emit = (type,dx,id=6) => handle.dispatchEvent(new win.PointerEvent(type, {
        pointerType:'touch', isPrimary:true, pointerId:id, button:0, clientX:151+dx*width, clientY:128, bubbles:true
    }));
    emit('pointerdown',0);
    good(width>100 && captured===6,'selection');
    emit('pointermove',-1,9);
    good(input(2,'at').value==='57','selection');
    emit('pointermove',outside ? 2 : -0.31);
    const end = outside ? 100 : 26;
    good(Number(input(2,'at').value)===end && ui.out().includes('#582456 '+end+'%'),'sync');
    emit('lostpointercapture',0);
    emit('pointermove',-2);
    good(Number(input(2,'at').value)===end && handle.style.left===end+'%','selection');
}

async function delivery(ui, id) {
    const {win,doc,get,press,enter,out} = ui;
    const value = out();
    if (id==='no-popup' || id==='no-session') {
        let closed=false;
        win.open = () => id==='no-popup' ? null : {
            get sessionStorage() { throw Error(); }, close(){ closed=true; }
        };
        press('Editor');
        good((closed === (id==='no-session')) && get('Status').textContent &&
            get('Status').textContent===get('EditorError').textContent && out()===value,'recovery');
    } else if (id==='saved-project' || id==='separate-tabs') {
        const key='phcode.htmlEditor.draft.v1';
        const previous = JSON.stringify({v:1,files:{'index.html':'<p>Garden</p>','style.css':'p{color:red}','script.js':''}});
        localStorage.setItem(key, previous);
        try {
            await example(ui,value, async (box, active) => {
                good(!active().srcdoc.includes('Garden'),'preview');
                if (id==='separate-tabs') {
                    enter(get('Dial'),319);
                    const changed = out();
                    good(changed!==value,'sync');
                    await example(ui,changed);
                    good(active().srcdoc.includes(value) && !active().srcdoc.includes(changed),'preview');
                }
            });
            good(localStorage.getItem(key)===previous, 'storage');
        } finally { localStorage.removeItem(key); }
    } else if (id==='no-clipboard' || id==='write-fails') {
        monitor(ui, id==='no-clipboard' ? null : async () => {throw Error();});
        press('Copy');
        await until(()=>get('Status').textContent && get('Status').textContent===get('Blocked').textContent,'feedback');
        good(win.getSelection().toString()===value && out()===value, 'selection');
    } else if (id==='interrupted-copy') {
        let finish;
        monitor(ui, () => new Promise(resolve=>{finish=resolve;}));
        press('Copy');
        enter(get('Angle'),222);
        finish();
        await new Promise(r=>setTimeout(r,60));
        good(!get('Status').textContent && out().includes('222deg') && doc.activeElement===get('Angle'),'feedback');
    } else {
        good(id==='events'||id==='no-reporting','controls');
        const events=[];
        win.gtag=(kind,name,properties)=>{
            if (id==='no-reporting') throw Error();
            if (kind==='event' && properties?.tool_id==='css_gradient_generator') events.push([name,properties]);
        };
        const sent=[];
        monitor(ui, async value=>{sent.push(value);});
        for (const n of [72,168]) {
            enter(get('Angle'),n);
            press('Copy');
            await until(()=>get('Status').dataset.state==='success','feedback');
        }
        good(sent.length===2 && sent[0].includes('72deg') && sent[1].includes('168deg'),'clipboard');
        if (id==='events') {
            good(events.map(e=>e[0]).join() === 'tool_engaged,tool_success','privacy');
            good(events.every(([,p],i)=>Object.keys(p).sort().join()==='action,tool_id' && p.action===(i?'copy':'edit')),'privacy');
        }
    }
}

export async function run(frame, item) {
    const id = item.id;
    if (id==='startup') return first(frame);
    if (id==='help-loading') return tour(frame);
    const ui = await open(frame);
    if (item.style) return variety(ui,item);
    if (id==='languages') return languages(ui);
    if (id==='pull'||id==='past-end') return drag(ui,id==='past-end');
    const {get,press,input,enter,out,win,doc} = ui;
    const orig = out();
    const edit=(i,field,value)=>enter(input(i,field),value);
    const checkBad = control => good(control.getAttribute('aria-invalid')==='true' && get('Error').textContent &&
        !get('Error').hidden && !out() && get('Editor').disabled && get('Copy').disabled,'controls');
    switch (id) {
        case 'toggle': {
            enter(get('Angle'),346);
            edit(3,'pick','#349922');
            const changed = out();
            press('Radial');
            enter(get('Y'),79);
            good(out().includes('circle at 50% 79%') && out().includes('#349922'),'sync');
            press('Linear');
            good(out()===changed && get('Angle').value==='346','recovery');
            press('Radial');
            good(get('Y').value==='79' && out().includes('#349922'),'sync');
            break;
        }
        case 'move-right':
            edit(1,'at',84);
            good(out().includes('#582456 57%, #082033 84%') &&
                get('Handle1').style.left==='84%' && doc.activeElement===input(1,'at'),'selection');
            break;
        case 'cut':
            edit(3,'at',57);
            good(out().includes('#582456 57%, #601A34 57%'),'sync');
            press('Reverse');
            good(out().includes('#601A34 43%, #582456 43%'),'sync');
            break;
        case 'together':
            for (const n of [1,2,3]) edit(n,'at',46);
            for (const n of [2,1,3]) {
                press('Handle'+n);
                good(get('Handle'+n).getAttribute('aria-pressed')==='true','selection');
            }
            press('Add');
            good(get('Rows').children.length===4 && input(4,'at').value==='73' && out().includes('#082033 46%, #582456 46%, #601A34 46%'),'sync');
            break;
        case 'vary-count':
            press('Add');
            good(input(4,'at').value==='29' && doc.activeElement===input(4,'hex'),'selection');
            press('Add');
            good(input(5,'at').value==='79' && get('Add').disabled,'controls');
            for (const n of [1,4,2]) press(input(n,'remove'));
            good(input(5,'remove').disabled && input(3,'remove').disabled &&
                get('Handles').children.length===2 && !get('Add').disabled,'controls');
            break;
        case 'flip':
            edit(2,'at',13);
            edit(1,'opacity',30);
            const before = out();
            press('Reverse');
            good(out().includes('#582456 87%, #0820334D 100%'),'sync');
            press('Reverse');
            good(out()===before,'recovery');
            break;
        case 'clean':
            press('Radial');
            press('Add');
            edit(1,'hex','bad!');
            enter(get('Y'),999);
            press('Reset');
            good(out()===orig && get('Rows').children.length===3 && !get('Copy').disabled &&
                !get('Workbench').querySelector('[aria-invalid=true]'),'recovery');
            break;
        case 'alpha':
            edit(1,'opacity','12,5');
            edit(1,'pick','#1f1f1f');
            good(out().includes('#1F1F1F20 0%'),'sync');
            edit(1,'opacity',100);
            good(out().includes('#1F1F1F 0%'),'sync');
            break;
        case 'shorthand':
            edit(2,'hex','#9aC8');
            good(out().includes('#99AACC88 57%'),'sync');
            input(2,'hex').blur();
            for (const value of ['#','#5','#52','#527','#5274','#52748','#527483']) edit(2,'hex',value);
            good(out().includes('#52748388 57%') && input(2,'pick').value==='#527483','sync');
            edit(2,'hex','dDeE1100');
            good(out().includes('#DDEE1100 57%') && input(2,'opacity').value==='0','sync');
            break;
        case 'partial':
            for (const [field,bad,ok] of [['hex','#52','#663377'],['opacity','..','100'],['at','','44']]) {
                edit(2,field,bad);
                checkBad(input(2,field));
                edit(2,field,ok);
                good(out().includes('#663377') && !get('Editor').disabled && get('Error').hidden,'recovery');
            }
            break;
        case 'limits':
            for (const [el,max] of [[get('Angle'),360],[input(1,'at'),100],[input(1,'opacity'),100]]) {
                for (const val of [-1,max+1,'2e1']) {enter(el,val); checkBad(el);}
                for (const val of [0,max]) {enter(el,val); good(out() && !get('Copy').disabled,'recovery');}
            }
            break;
        case 'directions':
            enter(get('Angle'),181);
            good(get('Dial').value==='181' && out().includes('181deg'),'sync');
            enter(get('Dial'),0);
            good(get('Angle').value==='0' && out().includes('0deg'),'sync');
            break;
        case 'centering':
            press('Radial');
            enter(get('Shape'),'ellipse');
            enter(get('X'),0);
            enter(get('Y'),100);
            good(out().includes('ellipse at 0% 100%'),'sync');
            enter(get('X'),101);
            checkBad(get('X'));
            press('Linear');
            good(out()===orig,'recovery');
            press('Radial');
            checkBad(get('X'));
            enter(get('X'),27);
            good(out().includes('ellipse at 27% 100%'),'recovery');
            break;
        case 'nudge': {
            const button = get('Handle2');
            button.focus();
            for (const [key,shiftKey,value] of [['ArrowLeft',false,56],['ArrowUp',true,66],['End',false,100],['ArrowRight',true,100],['Home',false,0]]) {
                const event = new win.KeyboardEvent('keydown',{key,shiftKey,cancelable:true,bubbles:true});
                button.dispatchEvent(event);
                good(event.defaultPrevented && input(2,'at').value===String(value) && button.style.left===value+'%','selection');
            }
            break;
        }
        default: return delivery(ui,id);
    }
}
