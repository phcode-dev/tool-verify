export const slug='base64-to-image';
const script='/assets/builder-tool-base64-to-image-Crq3DwlR.js';
export const pages=['en','de','es','fr','pt-br'].map(lang=>({
    lang,path:'/tools/'+(lang==='en'?'':lang+'/')+slug+'.html',
    ...(lang==='en'&&{delays:[script,script,script,script,script,'/strings/translated/pages/tools/'+slug+'/fr.json']})
}));
export const cases=['open-at-start','drag-at-start','text-then-file','file-then-text','file-then-blank','guide'].map((id,slot)=>({id,slot}));
for(const id of ["panel","sample","wipe","retry","newer","reject","late-new","late-text","late-empty","spanish","resize","rtl","focus","phone","copy-blocked","missing-encoding","padding","alphabet","bare","mime","vector","address","file-kind","bad-pixels","bytes","binary-limit","long","wide","multiple","trim","lines","mark","caps","short","frames","clear-pixel","uri","combined","saved-before-wipe","rename","mask","html"]){
    cases.push({id,...(id==='retry'&&{freshSafari:true})});
}
for(const way of ['paste','url','pick','drop','file','drag']){
    for(const kind of ['png','jpeg','gif','webp']){
        for(const out of ['plain','inline','download'])cases.push({id:[way,kind,out].join('-'),way,kind,out});
    }
}
