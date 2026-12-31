export const slug = 'html-validator';
export const checking = slug === 'html-validator';
const startup = ['file','edit','file-edit','file-erase','edit-file'];
const delays = startup.map(() => '/assets/builder-tool-html-validator-Bz3mTIrQ.js');
if (checking) delays.push({ missing: '/assets/html-validator-editor-B2D1rSHQ.js' }, { missing: '/assets/html-validator-worker-1mkVe3f2.js' },
    '/strings/translated/pages/tools/html-validator/es.json');
export const pages = ['en','de','es','fr','pt-br'].map(lang => ({
    lang, path: '/tools/' + (lang === 'en' ? '' : lang + '/') + slug + '.html',
    workers: ['/assets/html-validator-worker-1mkVe3f2.js'], delays
}));
export const cases = startup.map((order,index) => ({ id:'before-'+order, order, index }));
if (checking) {
    cases.splice(1,0,{id:'retry-check'},{id:'text-only'});
    cases.push({id:'early-notice'});
}
for (const wrap of ['page','piece']) {
    for (const method of ['open','paste']) {
        for (const kind of checking ? ['good','clash','nest','parent','repeated'] : ['live','step']) {
            cases.push({ id:[wrap,method,kind].join('-'), wrap, method, kind });
        }
    }
}
const other = checking ? ['replace','twice','translate','seek','encoding','no-execution','size','to-preview',
    'export','copy-denied','blank','focus','addresses','boundaries','limit-list'] :
    ['translate','untouched','late-file','undo','wide-line','encoding','viewport','scripts','anchors'];
for (const id of other) cases.push({ id });
if (checking) {
    for (const target of pages.slice(1)) cases.push({ id: 'to-preview-'+target.lang, target });
}
const languages = 'ar bg cs da de el en-gb es fa-ir fi fr gl hi hr hu id it ja ko lv ml nb nl pl pt-br pt-pt ro ru sk sr sv tr uk ur zh-cn zh-tw';
for (const locale of languages.split(' ')) cases.push({ id:'lang-'+locale, locale });

cases.push({ id: 'open-both-ways' });

for (const page of pages.slice()) {
    pages.push({path:page.path.replace('html-validator.html','html-viewer.html'),destination:true});
}

// Restart Safari only before a visit that opens its own document.
// Preserve startup recovery and the continuous language-switch sequence.
const boundaries = ['page-open-good', 'piece-open-good', 'replace', 'export', 'to-preview-de', 'open-both-ways'];
for (const item of cases) {
    if (boundaries.includes(item.id)) item.freshSafari = true;
}
