export const slug = 'image-resizer';
const worker = '/assets/image-resizer-worker-Ohp0IWfK.js';
const contract = '/assets/image-converter-contract-CzL4jBrJ.js';
export const pages = ['en','es','pt-BR','de','fr','it','ja'].map(lang => ({
    lang, path:'/tools/' + (lang === 'en' ? '' : lang.toLowerCase() + '/') + slug + '.html',
    workers:[worker,contract],
    // All locales share this single module worker and its pinned import.
    ...(lang==='en' ? {workerImports:{[worker]:[contract]}} : {}),
    delays:['/assets/png-pdf-1-Bl-NIRvw.png']
}));

export const cases = [{id:'waiting-for-photo'}];
for (const kind of ['png','webp','jpg']) for (const via of ['drop','browse']) for (const frame of ['square','contain']) {
    cases.push({id:[kind,via,frame].join('-'), kind, via, frame});
}
for(const id of ['relabel','two-outputs','alpha','payload','bundle','crop','camera','bad-items',
    'new-files','interrupt','too-large','compact']) cases.push({id});
for(const page of pages.slice(1)) cases.push({id:'page-'+page.lang, page});
const locales = 'ar bg cs da de el en-gb es fa-ir fi fr gl hi hr hu id it ja ko lv ml nb nl pl pt-br pt-pt ro ru sk sr sv tr uk ur zh-cn zh-tw';
for(const locale of locales.split(' ')) cases.push({id:'lang-'+locale,locale});
