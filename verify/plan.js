export const slug = 'hash-generator';
const script = '/assets/tool-hash-generator-BP4t4Et7.js';
const opening = ['before', 'paste'];
const messages = ['Vega','VEGA','Vega\n','Açaí 🎧','sky.txt','nautical.'.repeat(1800)];
const examples = messages.map((sample,index) => ({ id:'check-' + index, sample, index }));
const more = [];
export const pages = ['en','es','de','fr','pt-br'].map(lang => ({
    lang, path:'/tools/' + (lang === 'en' ? '' : lang + '/') + slug + '.html',
    delays:opening.map(() => script)
}));
export const cases = [
    ...opening.map((id, delay) => ({ id, delay })), ...examples,
    { id:'direct-language' }, { id:'retain-input' }, ...more.map(id => ({ id })), { id:'copy-refused' }
];
const langs = 'ar bg cs da de el en-gb es fa-ir fi fr gl hi hr hu id it ja ko lv ml nb nl pl pt-br pt-pt ro ru sk sr sv tr uk ur zh-cn zh-tw';
for (const code of langs.split(' ')) cases.push({ id:'interface-'+code, code });
