import { pages } from './plan.js';
import { good, until } from './controls.js';
import { open } from './entry.js';
const translations = async code => {
    const response = await fetch('/strings/translated/pages/tools/css-gradient-generator/'+code+'.json');
    good(response.ok,'translation');
    return response.json();
};
export async function tour(frame) {
    for (const page of pages.filter(p => p.locale)) {
        const {doc,get} = await open(frame,page);
        const { strings } = await translations(page.locale);
        const headings = [...doc.querySelectorAll('.tool-help summary [data-i18n]')];
        good(headings.length === 11,'labels');
        for (const heading of headings) {
            const item = heading.closest('details');
            if (!item.open) heading.closest('summary').click();
            const text = item.querySelector('p[data-i18n]');
            good(item.open && heading.textContent.trim() === strings[heading.dataset.i18n] &&
                text.textContent.trim() === strings[text.dataset.i18n],'translation');
        }
        good(get('Preview').offsetHeight > 100 && get('Copy').offsetHeight >= 44,'bounds');
    }
}
export async function languages(ui) {
    const {get,doc,frame,input,enter,press,out} = ui;
    press('Radial');
    enter(get('Shape'),'ellipse');
    enter(get('X'),24);
    enter(input(2,'hex'),'#FFAA27');
    const initial = out();
    for (const lang of ['de','ml','ar','pt-br']) {
        const {strings,dir}=await translations(lang);
        enter(input(2,'at'),'1z');
        doc.querySelector('button.language-option[data-lang="'+lang+'"]').click();
        await until(() => doc.documentElement.lang.toLowerCase() === lang &&
            get('Error').textContent === strings.GRADIENT_INVALID_POSITION,'active-language');
        good(doc===frame.contentDocument && doc.documentElement.dir===dir,'navigation');
        good(!out() && get('Copy').disabled && input(2,'at').value==='1z' &&
            input(2,'hex').value==='#FFAA27' && get('Handle2').getAttribute('aria-pressed')==='true','selection');
        enter(input(2,'at'),57);
        good(out()===initial && get('X').value==='24','recovery');
        for (const width of [320,620,1210]) {
            frame.width=width;
            await until(() => ui.win.innerWidth === width,'layout');
            await doc.fonts.ready;
            good(doc.documentElement.scrollWidth <= doc.documentElement.clientWidth+1,'overflow');
            for (const button of get('Workbench').querySelectorAll('button,input,select')) {
                const box = button.getBoundingClientRect();
                if (!box.width && !box.height) continue;
                good(box.width >= 43.9 && box.height >= 43.9 && box.left >= -1 && box.right <= width+1,'bounds');
            }
        }
    }
}
