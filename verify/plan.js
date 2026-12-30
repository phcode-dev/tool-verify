export const slug = 'json-unescape';
const entry = '/assets/builder-tool-json-unescape-xa_SQBSC.js';
const enhanced = '/assets/json-string-editor-CtZAuVIz.js';
export const pages = ['en','es','pt-br','fr','de'].map(lang => ({
    lang, path:'/tools/' + (lang === 'en' ? '' : lang + '/') + slug + '.html',
    ...(lang === 'en' && { delays:[entry, {missing:enhanced}, entry, entry, entry, entry, '/strings/translated/pages/tools/json-unescape/fr.json'] })
}));

export const cases = [
    {id:'warm-value', slot:0}, {id:'plain-box'}, {id:'amend-plain'},
    {id:'pick-last',slot:2}, {id:'revise-last',slot:3}, {id:'blank-last',slot:4},
    {id:'first-example',slot:5}, {id:'read-help',slot:6}
];
for (const id of [
    'demo','broken-slash','partial','array','nothing','zero-byte','flag','orphan','padding',
    'inside','angle','folder','mark','broken-bytes','filename','above','exact','large-output',
    'erase','suffix','another','keep','slow-open','switch','locale','swap-width',
    'stale','blocked','retry','private','keys','phone'
]) cases.push({id});
for (const operation of ['read','quote']) {
    for (const method of ['clip','json','txt']) {
        for (const sample of ['dialog','returns','greek','slash','layer','indent']) {
            for (const target of ['write','save']) {
                const first = cases.length === 39;
                cases.push({id:[method,operation,sample,target].join('-'),operation,method,sample,target,
                    ...(first && {freshSafari:true})});
            }
        }
    }
}

cases.push({id:'path-equivalence'});
