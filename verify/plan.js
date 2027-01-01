export const slug='json-to-table';
const entry='/assets/builder-tool-json-to-table-CTnLdlrq.js';
const editor='/assets/json-code-editor-DKu6Uc2k.js';
const worker='/assets/json-to-table-worker-BhyzLpPD.js';
export const pages=['en','de','es','fr','pt-br'].map(lang=>({
    lang,path:'/tools/'+(lang==='en'?'':lang+'/')+slug+'.html',
    workers:[worker],
    ...(lang==='en'&&{delays:[entry,{missing:editor},entry,editor,entry,entry,entry,entry,
        '/strings/translated/pages/tools/json-to-table/fr.json']})
}));
export const cases=[
    {id:'plain',slot:0}, {id:'keep-range',slot:2}, {id:'pick-last',slot:4},
    {id:'edit-last',slot:5}, {id:'erase-last',slot:6}, {id:'button',slot:7}, {id:'help',slot:8}
];
for(const id of [
    'panel','example','blank','signature','line-endings','encoding','filename','large','limit',
    'type','several','bad-replacement','syntax','unique','escape','empty-key','depth','many',
    'rows','width','area','no-columns','spaces','later','dots','unit','keys-in-order','literal',
    'zero','array','number','labels','clear','again','slow-file','slow-render','invalid-edit',
    'supersede','erase','service','blocked','standalone','local','keyboard','phone',
    'rotation','language','example-text','code','view'
]) cases.push({id,...(id==='again'&&{freshSafari:true})});
for(const kind of ['paste','pick','drag']){
    for(const shape of ['first','team','absent','nested','big','world','quoting','stagger']){
        for(const send of ['copy','save'])cases.push({id:[kind,shape,send].join('-'),kind,shape,send});
    }
}
