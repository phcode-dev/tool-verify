export const slug = 'json-compare';
const entry = '/assets/tool-json-compare-VCiMwB9i.js';
const editor = '/assets/json-code-editor-CT8081VE.js';
const worker = '/assets/json-compare-worker-DngpOQNJ.js';

// The runner holds each of these requests once, in order. The first visit
// uses /outage so a failed dynamic import cannot affect later WebKit visits.
export const frenchBundle = '/strings/translated/pages/tools/' + slug + '/fr.json';
const delays = [entry, {missing:editor}, entry, entry, entry, entry, entry, frenchBundle, entry, entry];
export const pages = ['en','es','pt-BR','de','fr'].map(lang => ({
    lang, path:'/tools/' + (lang === 'en' ? '' : lang.toLowerCase() + '/') + slug + '.html',
    workers:[worker], delays
}));

export const cases = [];
let sequence = 0;
function add(group, params={}) {
    cases.push({id:'q'+String(++sequence).padStart(3,'0'), group, ...params});
}
add('native', {hold:0});
add('early', {hold:2, first:'Original'});
add('early', {hold:3, first:'Changed'});
add('supersede', {hold:4});
add('fallback', {hold:5});
add('startup', {hold:6});
// A file drop can arrive before either editor is ready. Keep existing case IDs stable.
cases.push({id:'either-pane',group:'early-drop'});
// Finish the visits with held scripts before the visit waiting on the language file.
add('early-locale', {page:pages.find(page=>page.lang==='fr'), bundleHold:7});

for (const first of ['Original','Changed']) {
    for (const via of ['file','drop','paste']) {
        for (const highlight of [true,false]) add('report',{first,via,highlight});
    }
}
for (const group of [
    'example','manual','undo','invalid-left','invalid-right','duplicate',
    'same','exact','scalar','array','missing','types','escape',
    'markers','offscreen','add-gap','remove-gap','multiline','rotate',
    'one-draft','two-drafts','active-read','active-comparison',
    'replacement','clear-read','privacy','help',
    'empty','identity','versions','rtl','manual-input','reselect','adjacent','immediate'
]) add(group);
cases.push({id:'remeasure',group:'remeasure'});
pages.slice(1).forEach((page,i)=>add('direct',{page,width:[320,390,768,1280][i]}));
const languages = 'ar bg cs da de el en-gb es fa-ir fi fr gl hi hr hu id it ja ko lv ml nb nl pl pt-br pt-pt ro ru sk sr sv tr uk ur zh-cn zh-tw';
for (const locale of languages.split(' ')) add('translate',{locale});
// Exhaust the startup dependencies before continuing in a fresh browser.
for (const first of ['q008','q014','q020','q026','q032','q038','q044','q050','remeasure']) {
    const item=cases.find(x=>x.id===first);
    if (!item) throw Error('unexpected case');
    item.freshSafari=true;
}

