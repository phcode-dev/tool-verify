import {slug} from './plan.js';
import {compare} from './entry.js';
import {ensure,waitFor,click,focusPath,draft,visible,text,current,checkWidth,sides,editor} from './controls.js';

export async function change(ui,locale) {
    const {frame,doc,c}=ui;
    const menu=()=>doc.querySelector('.language-option[data-lang="'+locale+'"]');
    await waitFor(menu,'language-menu');
    menu().click();
    const reply=await fetch('/strings/translated/pages/tools/'+slug+'/'+locale+'.json');
    ensure(reply.ok,'translation');
    const {strings,dir}=await reply.json();
    const heading=doc.querySelector('main h1');
    await waitFor(()=>doc.documentElement.lang.toLowerCase()===locale &&
        doc.documentElement.dir===dir && heading.textContent.trim()===strings[heading.dataset.i18n],'active-language');
    await doc.fonts.ready;
    ensure(frame.contentDocument===doc,'navigation');
    ensure(text(c('CompareBtn'))===strings.JSON_COMPARE_RUN.trim().replace(/\s+/g,' ') &&
        c('Prev').getAttribute('aria-label')===strings.JSON_COMPARE_PREV,'translation');
    if (dir==='rtl') {
        ensure([c('Pointer'),...sides.map(s=>editor(ui,s))].every(node=>
            ui.win.getComputedStyle(node).direction==='ltr'),'layout');
    }
    checkWidth(ui);
}

export const terrain=['{"base":14,"peak":31,"ridge":45}','{"base":26,"peak":73,"ridge":53}'];
export async function selectedResult(ui) {
    await compare(ui,...terrain);
    await focusPath(ui,'/base');
    click(ui,'Next');
    await focusPath(ui,'/peak');
    return sides.map(side=>draft(ui,side));
}
export async function translated(ui,locale,before) {
    await change(ui,locale);
    await focusPath(ui,'/peak');
    const {c}=ui;
    ensure(sides.every((s,i)=>draft(ui,s)===before[i] && current(ui,s)?.textContent.includes('"peak"')),'sync');
    ensure(visible(c('Summary')) && text(c('Summary')) && !c('CopyBtn').disabled,'preview');
    click(ui,'Prev');
    await focusPath(ui,'/base');
    click(ui,'Next');
    await focusPath(ui,'/peak');
}
