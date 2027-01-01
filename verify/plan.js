export const slug='yaml-to-json';
const script='/assets/builder-tool-yaml-to-json-B8VCYiiC.js';
const editor='/assets/json-string-editor-BB7tx46x.js';
export const pages=['en','es','pt-br','fr','de'].map(lang=>({
    lang,workers:['/assets/yaml-to-json-worker-yCkbPekk.js'],path:'/tools/'+(lang==='en'?'':lang+'/')+slug+'.html',
    ...(lang==='en'&&{delays:[script,{missing:editor},script,script,script,'/strings/translated/pages/tools/yaml-to-json/fr.json']})
}));
export const cases=[
    {id:'pure-text',slot:0}, {id:'pick-last',slot:2}, {id:'revise-last',slot:3},
    {id:'blank-last',slot:4}, {id:'read-help',slot:5}
];
for(const id of [
    'demo','no-data','just-note','signature','bad-byte','stem','large','maximum',
    'not-settings','several','untouched','numeric-key','mixed-key','repeat-key','inherit',
    'typed','infinity','flag','sign','breaks','nothing','earlier','missing','endless',
    'large-alias','deep','last-error','blank','another','delay-file','delay-processing',
    'amend','locale','swap-width','retry','blocked','save-and-read','safe','keys','phone','panel'
])cases.push({id});
for(const method of ['clip','yaml','yml']){
    for(const sample of ['digits','postal','sequence','prose','reuse','section','script']){
        for(const target of ['write','save']){
            cases.push({id:[method,sample,target].join('-'),method,sample,target,...(cases.length===46&&{freshSafari:true})});
        }
    }
}
