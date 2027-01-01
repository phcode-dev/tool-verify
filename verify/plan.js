export const slug='json-to-json-schema';
const script='/assets/builder-tool-json-to-json-schema-DY1BJCZ7.js';
const editor='/assets/json-string-editor-BB7tx46x.js';
const worker='/assets/json-to-json-schema-worker-BsqNzgeN.js';
export const pages=['en','es','pt-br','fr','de'].map(lang=>({
    lang,workers:[worker],path:'/tools/'+(lang==='en'?'':lang+'/')+slug+'.html',
    ...(lang==='en' && {delays:[script,{missing:editor},script,editor,script,script,script,'/strings/translated/pages/tools/'+slug+'/fr.json']})
}));
export const cases=[
    {id:'pure-text',slot:0},{id:'mount-after-type',script:2,slot:3},
    {id:'pick-last',slot:4},{id:'revise-last',slot:5},{id:'blank-last',slot:6},{id:'read-help',slot:7}
];
for(const id of [
    'panel','demo','guide-recipe','no-data','signature','cr','bad-byte','stem','large','maximum',
    'other-kind','several','untouched','dangling','twice','alias','odd-spaces',
    'deep','long-array','link-value','literal-ref','large-digits','half-character','object-names',
    'records','output-check','no-elements','blank','another','delay-file','delay-processing',
    'amend','blocked','retry','save-and-read','safe','keys','phone','swap-width','locale'
]) cases.push({id});
for(const method of ['clip','browse','drag']){
    for(const sample of ['profile','project','looks-numeric','path','mixed','unicode','nothing','fraction']){
        for(const target of ['write','save']){
            cases.push({id:[method,sample,target].join('-'),method,sample,target,
                ...(method==='clip'&&sample==='profile'&&target==='write'&&{freshSafari:true})});
        }
    }
}
