// Only deliberate, bounded failures can reach the runner. Browser exception
// messages can contain document contents or machine-specific information.
export class CheckFailure extends Error {}
export function ensure(value,category='sync') {
    if (!value) throw new CheckFailure(category);
}
export const pause = ms => new Promise(resolve => setTimeout(resolve,ms));
export async function waitFor(predicate,category='action-timeout') {
    const end = Date.now()+14000;
    while (!await predicate()) {
        ensure(Date.now()<end,category);
        await pause(33);
    }
}
export function visible(element) {
    return !!element?.getClientRects().length &&
        element.ownerDocument.defaultView.getComputedStyle(element).visibility!=='hidden';
}
export const sides = ['Original','Changed'];
export const other = side => side==='Original' ? 'Changed' : 'Original';
export const text = node => node.textContent.trim().replace(/\s+/g,' ');
export const masked = node => !!node?.closest('[data-clarity-mask="true"]');

export function click(ui,name) {
    const element=ui.c(name);
    ensure(visible(element) && !element.disabled,'controls');
    element.click();
}

export function editor(ui,side) {
    const rich=ui.c(side+'Code').querySelector('.cm-content');
    return visible(rich) ? rich : ui.c(side);
}
export function rows(ui,side) {
    return Array.from(ui.c(side+'Code').querySelectorAll('.cm-line'));
}
// Inspect only short drafts through the visible editor. Long documents
// use rendered row geometry and an independently expected change report.
export function draft(ui,side) {
    const area=editor(ui,side);
    return area.tagName==='TEXTAREA' ? area.value :
        rows(ui,side).map(line=>{
            // A blank editor renders its placeholder inside the empty line.
            if (!line.querySelector('.cm-placeholder')) return line.textContent;
            const copy=line.cloneNode(true);
            copy.querySelector('.cm-placeholder').remove();
            return copy.textContent;
        }).join('\n');
}
export function scroller(ui,side) {
    return ui.c(side+'Code').querySelector('.cm-scroller');
}
export function selected(ui) {
    return text(ui.c('Pointer'));
}
export function current(ui,side) {
    return ui.c(side+'Code').querySelector('.cm-cmp-current, .cm-cmp-current-gap');
}
export async function result(ui) {
    await waitFor(()=>visible(ui.c('DiffBar')) && visible(ui.c('CopyBtn')) &&
        !ui.c('CopyBtn').disabled && text(ui.c('Summary')),'preview');
    ensure(!visible(ui.c('Equal')) && !visible(ui.c('Error')),'preview');
}
export async function focusPath(ui,path) {
    await waitFor(()=>visible(ui.c('DiffBar')) && selected(ui)===path,'selection');
}
export async function toggle(ui,enabled) {
    const box=ui.c('Highlight');
    if (box.checked!==enabled) click(ui,'Highlight');
    ensure(box.checked===enabled,'controls');
    await waitFor(()=>sides.every(side=>!!current(ui,side)===enabled),'layer');
}
export async function clear(ui) {
    click(ui,'ClearBtn');
    await waitFor(()=>sides.every(s=>draft(ui,s)==='') && !visible(ui.c('DiffBar')) &&
        !visible(ui.c('Equal')) && !visible(ui.c('Error')),'reset');
    ensure(!visible(ui.c('Report')) && !visible(ui.c('Handoff')),'reset');
}
export function checkWidth(ui) {
    ensure(ui.doc.documentElement.scrollWidth<=ui.win.innerWidth+1,'overflow');
}

export function clipboard(ui,denied=false) {
    const capture={modern:0,legacy:0,value:''};
    Object.defineProperty(ui.win.navigator,'clipboard',{configurable:true,value:{
        async writeText(value) {
            capture.modern++;
            if (denied) throw new ui.win.DOMException('Unavailable','NotAllowedError');
            capture.value=value;
        }
    }});
    const native=ui.doc.execCommand;
    ui.doc.execCommand=function(command,...args) {
        if (command.toLowerCase()!=='copy') return native.call(this,command,...args);
        capture.legacy++;
        return false;
    };
    return capture;
}
export async function copy(ui) {
    const capture=clipboard(ui);
    click(ui,'CopyBtn');
    await waitFor(()=>capture.value,'copy');
    ensure(capture.modern===1 && !capture.legacy,'copy');
    return capture.value;
}
export function reportRows(report,counts,expected) {
    const [heading,...rows]=report.trim().split(/\r?\n/).filter(line=>line.trim());
    ensure(heading==='JSON differences: '+counts,'copy');
    const actual=rows.sort();
    const wanted=[...expected].sort();
    ensure(actual.length===wanted.length && wanted.every((line,i)=>actual[i]===line),'copy');
}
export function checkReport(ui,report,counts,expected) {
    ensure(text(ui.c('Summary'))===counts.replaceAll(', ',' · '),'preview');
    reportRows(report,counts,expected);
}

// Defer just the next matching browser operation, keeping its arguments
// inside this frame. Do not inspect worker messages or record file payloads.
export function holdOperation(ui,kind) {
    let start,release;
    const pending=new Promise(resolve=>{ release=resolve; });
    const deferred=[];
    function hold(target,method,mode) {
        if (typeof target?.[method]!=='function') return;
        const original=target[method];
        target[method]=function(...args) {
            const file=mode==='promise' ? this : args[0];
            if (start || (kind==='file' && file?.name!=='slow.json')) return original.apply(this,args);
            start=true;
            const eventual=pending.then(()=>original.apply(this,args));
            if (mode==='promise') return eventual;
        };
        deferred.push(()=>{target[method]=original;});
    }
    const w=ui.win;
    if (kind==='file') {
        for (const key of ['text','arrayBuffer','bytes']) hold(w.Blob.prototype,key,'promise');
        for (const key of ['readAsText','readAsArrayBuffer']) hold(w.FileReader.prototype,key);
    } else {
        hold(w.Worker.prototype,'postMessage');
    }
    return {
        wait:()=>waitFor(()=>start,'events'),
        release() {
            for (const restore of deferred) restore();
            release();
        }
    };
}
