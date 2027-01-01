export const slug='image-cropper';
const modulePath='/assets/builder-tool-image-cropper-PImVCK7y.js';
export const pages=['en','es','pt-br','de','fr'].map(lang=>({
    lang,path:'/tools/'+(lang==='en'?'':lang+'/')+slug+'.html',
    ...(lang==='en'&&{delays:[modulePath,'/strings/translated/pages/tools/image-cropper/en.json']})
}));
export const cases=[{id:'loading',slot:0},{id:'kept',slot:1}];
for(const id of [
    'again','css','switch','screen','discard','selection','sample','edge','large',
    'pin','motion','other','damage','blank','scale','interrupt','newer','outdated',
    'twice','drag','release','arrows','write','edit','responsive','circle','turn',
    'profile','read','save','local','stem','optional','personal','project','round','slider','restore'
]) cases.push({id});
for (const format of ['jpg','png','web']) {
    for (const orientation of ['row','col']) {
        for (const point of ['first','mid','last']) {
            for (const shape of ['box','long','disc']) {
                const id=[format,orientation,point,shape].join('-');
                cases.push({id,format,orientation,point,shape,...(id==='jpg-row-first-box'&&{freshSafari:true})});
            }
        }
    }
}
cases.push({id:'path-equivalence'});

cases.push({id:'other-keys'});
