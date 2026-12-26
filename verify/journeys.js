import { check,wait } from './controls.js';
import { verifyExport } from './entry.js';

export async function exercise(frame, ui, task) {
    const { read,set,format,by,language,doc }=ui;
    if (task==='default-route') {
        doc.querySelector('button.language-option[data-lang=es]').click();
        await wait(()=>frame.contentDocument!==doc && frame.contentDocument?.location.pathname==='/tools/es/color-palette-generator.html' &&
            frame.contentDocument?.readyState==='complete' && frame.contentDocument?.documentElement?.lang==='es' &&
            frame.contentDocument?.querySelector('#paletteSwatchGrid [data-color]'),'navigation');
        return;
    }
    if (task==='photo-link') {
        const link=doc.querySelector('details a[href="/tools/image-color-picker.html"]');
        check(link && link.textContent.trim(),'navigation');
        link.closest('details').open=true;
        check(link.getClientRects().length,'layout');
        return;
    }
    const start=read();
    if (task==='finish-typing') {
        set('BaseInput','#12','input');
        await language('es');
        check(read().user==='#12' && by('BaseInput').getAttribute('aria-invalid')==='true');
        check(read().data===start.data && read().colors.join()===start.colors.join());
        set('BaseInput','#123ABC','input');
        await wait(()=>read().colors[0]==='#123ABC' && by('BaseInput').getAttribute('aria-invalid')!=='true');
        return;
    }
    if (task==='change-export') {
        format('tokens');
        const before=read().data;
        await language('fr');
        check(read().user===start.user && read().data===before);
        verifyExport(ui,start.colors.length,'tokens');
        return;
    }
    set('BaseInput','#287596','input');
    set('HarmonySelect','triadic');
    if (task==='grow-shrink') {
        let colors=[], copied;
        Object.defineProperty(frame.contentWindow.navigator,'clipboard',{configurable:true,value:{
            writeText:async hex=>{copied=hex;}
        }});
        for (const count of [12,3,6]) {
            set('SizeSelect', count);
            const after=read();
            check(after.user==='#287596' && after.colors[0]===after.user && after.harmony==='triadic');
            check(after.colors.slice(0,colors.length).every((c,i)=>c===colors[i]));
            verifyExport(ui,count,'css');
            colors=after.colors;
            copied=null;
            // Check the actual hit area as the new row appears. A direct
            // button.click() can activate a button hidden by a transition.
            const button = ui.items()[count - 1].querySelector('.palette-generator-swatch-copy');
            button.scrollIntoView({block: 'center', inline: 'center', behavior: 'instant'});
            const sample = () => {
                const box = button.getBoundingClientRect();
                const hit = doc.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
                check(hit && button.contains(hit), 'layout');
                return hit;
            };
            await new Promise(resolve => frame.contentWindow.requestAnimationFrame(resolve));
            sample();
            await new Promise(resolve => frame.contentWindow.requestAnimationFrame(resolve));
            sample().click();
            await wait(()=>copied===colors[count-1],"copy");
        }
        return;
    }
    check(task==='change-language','initial');
    set('SizeSelect',10);
    format('tailwind');
    verifyExport(ui,10,'tailwind');
    const snapshot=read();
    check(snapshot.user==='#287596' && snapshot.harmony==='triadic');
    for (const lang of ['es','ar','de']) {
        await language(lang);
        await new Promise(resolve=>frame.contentWindow.requestAnimationFrame(resolve));
        check(JSON.stringify(read())===JSON.stringify(snapshot),'sync');
        verifyExport(ui,10,'tailwind');
    }
}
