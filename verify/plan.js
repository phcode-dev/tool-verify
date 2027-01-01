export const slug='json-to-typescript';
const script='/assets/builder-tool-json-to-typescript-CB0GL41G.js';
const editor='/assets/json-string-editor-BB7tx46x.js';
export const pages=['en','es','pt-br','fr','de'].map(lang=>({
    workers:['/assets/json-to-typescript-worker-DBvxRjX1.js'],
    lang, path:'/tools/'+(lang==='en'?'':lang+'/')+slug+'.html',
    ...(lang==='en'&&{delays:[script,{missing:editor},script,editor,script,script,script,'/strings/translated/pages/tools/json-to-typescript/fr.json']})
}));
export const cases=[
    {id:'pure-text',slot:0}, {id:'switch-editor',slot:2}, {id:'pick-last',slot:4},
    {id:'revise-last',slot:5}, {id:'blank-last',slot:6}, {id:'read-help',slot:7}
];
for(const id of [
    'demo','no-data','signature','breaks','bad-byte','stem','large','maximum','not-source',
    'several','untouched','trailing','conflict','alternate','spaced','deep','many','dict','list',
    'blank','another','delay-file','ignore-old','amend','retry','blocked','save-and-read','safe',
    'keys','phone','swap-width','locale','panel'
])cases.push({id,...(id==='another'&&{freshSafari:true})});
for(const method of ['clip','file','drag']){
    for(const sample of ['seat','points','numeric','location','range','sky','distance','date']){
        for(const target of ['write','save']){
            cases.push({id:[method,sample,target].join('-'),method,sample,target,...(cases.length===39&&{freshSafari:true})});
        }
    }
}
