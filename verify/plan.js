export const slug = 'jwt-decoder';
const script = '/assets/tool-jwt-decoder-DW1y45W3.js';
const opening = ['before','incomplete','editing-locale'];
const examples = [];
for (const algorithm of ['HS256','HS384','HS512']) {
    for (const sample of ['River','氷 café']) examples.push({ id:algorithm+'-'+(sample==='River'?'latin':'world'), algorithm, sample });
}
const more = ['clock','non-text','keep-claims'];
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
