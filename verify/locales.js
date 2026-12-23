import {check,wait} from './controls.js';
export async function inspectFocus(frame, ui, slot) {
    const role=slot===0?'copy':'use';
    const tile=ui.items()[1];
    const expected=tile.dataset.color;
    const btn=tile.querySelector('.palette-generator-swatch-'+role);
    let saved;
    if (slot===0) Object.defineProperty(frame.contentWindow.navigator,'clipboard',{configurable:true,value:{
        writeText:async value=>{ saved=value; }
    }});
    try {
        btn.focus();
        check(ui.doc.activeElement===btn,'controls');
    } finally {
        check((await fetch('/resume/'+slot)).status===204,'load-timeout');
    }
    const url='/strings/translated/pages/tools/color-palette-generator/'+(slot===0?'es':'fr')+'.json';
    const {strings}=await fetch(url).then(reply=>reply.json());
    await wait(()=>ui.doc.readyState==='complete' && tile.querySelector('.palette-generator-swatch-copy').textContent.trim()===strings.PALETTE_GENERATOR_COPY_COLOR,'translation');
    check(btn.isConnected && ui.doc.activeElement===btn,'controls');
    btn.click();
    if (slot===0) await wait(()=>saved===expected,'copy');
    else await wait(()=>ui.read().user===expected && ui.read().colors[0]===expected);
}
