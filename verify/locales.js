import {ensure, waitFor, download, equal} from './controls.js';
import {slug} from './plan.js';
export async function change(ui,language) {
    const {doc,frame}=ui, root=doc.documentElement;
    const find=()=>doc.querySelector('.language-option[data-lang="'+language+'"]');
    await waitFor(find,'language-menu');
    find().click();
    const reply=await fetch('/strings/translated/pages/tools/'+slug+'/'+language+'.json');
    ensure(reply.ok,'translation');
    const {strings,dir}=await reply.json();
    await waitFor(()=>root.lang.toLowerCase()===language && root.dir===dir &&
        doc.querySelector('main h1').textContent.trim()===strings.TOOL_IMAGE_RESIZER,'active-language');
    ensure(frame.contentDocument===doc,'navigation');
    return strings;
}
export async function translated(ui,lang,bytes) {
    const strings=await change(ui,lang);
    await ui.doc.fonts.ready;
    const link=ui.control('Download');
    ensure(ui.control('Width').value==='44' && ui.control('Height').value==='32' &&
        ui.doc.querySelector('input[name="resizeMode"]:checked').value==='crop' &&
        ui.list()[0].querySelector('bdi').textContent==='kite.png' && link.download==='kite.png','sync');
    equal(bytes,await download(link));
    ensure(ui.control('Submit').textContent.trim()===strings.IRS_RESIZE,'translation');
    ensure(ui.doc.documentElement.scrollWidth<=ui.win.innerWidth+1,'overflow');
}
