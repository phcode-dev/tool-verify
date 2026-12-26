export const slug = 'color-palette-generator';
const pack = code => '/strings/translated/pages/tools/' + slug + '/' + code + '.json';
export const pages = ['en','es','fr','de','pt-br'].map(lang => ({
    path:'/tools/' + (lang === 'en' ? '' : lang + '/') + slug + '.html',
    lang, delays:[pack('es'),pack('fr')]
}));
export const cases = [{id:'copy-while-loading'}, {id:'choose-while-loading'}];
for (const count of [3,5,6,10,12]) for (const kind of ['css','tokens','tailwind']) {
    cases.push({id:kind+'-'+count, count, kind});
}
for (const id of ['change-language','finish-typing','change-export','default-route','photo-link','grow-shrink']) cases.push({id});
