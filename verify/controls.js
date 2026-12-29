export function check(value, code='controls') {
    if (!value) throw Error(code);
}
export function same(actual, expected, code='sync') {
    check(JSON.stringify(actual)===JSON.stringify(expected),code);
}
export const visible = e => !!e?.getClientRects().length && e.getBoundingClientRect().height>0 &&
    e.ownerDocument.defaultView.getComputedStyle(e).visibility==='visible';
export async function until(read, code='action-timeout', max=12000) {
    const end=performance.now()+max;
    while(!await read()){
        check(performance.now()<end,code);
        await new Promise(done=>setTimeout(done,30));
    }
}
export const paint = () => new Promise(f=>requestAnimationFrame(()=>requestAnimationFrame(f)));
export function fire(el,type) {
    const view=el.ownerDocument.defaultView;
    el.dispatchEvent(new view.Event(type,{bubbles:true}));
}
export function click(el){
    check(visible(el)&&!el.matches(':disabled'),'controls');
    el.click();
}
export function set(el,value){
    check(visible(el)&&!el.matches(':disabled'),'selection');
    el.focus();
    el.value=value;
    fire(el,'input');
    fire(el,'change');
    el.blur();
}
export async function save(button, expected){
    // Record the actual file produced by the app without invoking the OS save dialog.
    const win=button.ownerDocument.defaultView;
    const proto=win.HTMLAnchorElement.prototype, send=proto.click;
    let file;
    proto.click=function(){
        if(!this.download)return send.call(this);
        check(this.download===expected && this.href.startsWith('blob:'),'labels');
        file=fetch(this.href).then(async r=>{
            check(r.ok,'preview');return new Uint8Array(await r.arrayBuffer());
        });
    };
    try {
        click(button);
        await until(()=>file,'preview');
        const bytes=await file;
        check(bytes.length,'preview');
        return bytes;
    } finally {proto.click=send;}
}
