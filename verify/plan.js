export const slug='markdown-table-generator';
const script='/assets/builder-tool-markdown-table-generator-YW3IboHe.js';
const editor='/assets/markdown-code-editor-CWtVfJQn.js';
export const pages=['en','es','pt-br','de','fr'].map(lang=>({
    lang,path:'/tools/'+(lang==='en'?'':lang+'/')+slug+'.html',
    ...(lang==='en' && { delays:[script,script,script,script,script,
        '/strings/translated/pages/tools/markdown-table-generator/fr.json',{missing:editor},script,script] })
}));
export const cases=[
    {id:'type-now',slot:0},{id:'pick-last',slot:1},{id:'write-last',slot:2},
    {id:'blank-last',slot:3},{id:'first-example',slot:4},
    // Consume every script hold before a scenario that needs the module to request another resource.
    {id:'tab-before-open',slot:7},{id:'comma-before-language',slot:8},
    {id:'read-help',slot:5},{id:'plain-box',slot:6}
];
for(const id of [
    'tour','cells','choose','two-ways','just-rows','city','dialog','lines','space','digits',
    'special','anchor','script','dos','jagged','broken-quote','blank','zero','signature',
    'encoding','wrong-file','exact','above','many','tall','columns','scroll','single-value',
    'stem','move','position','code','translate','turn','empty','swap','keep','slow-file',
    'stale','blocked','retry','private','keys','phone','from-csv','from-tsv','stay-manual'
]) cases.push({id});
for (const origin of ['typed','csv','tsv']) {
    for (const cut of ['guess','commas','tabs']) {
        for (const horizontal of ['none','left','center','right']) {
            for (const action of ['save','write']) {
                const first=cases.length===56;
                cases.push({id:[origin,cut,horizontal,action].join('-'), origin,cut,horizontal,action,
                    ...(first&&{freshSafari:true})});
            }
        }
    }
}

cases.push({id:'path-equivalence'});
