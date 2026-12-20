export const slug = 'url-encode-decode';
const script = '/assets/tool-url-encode-Ct-wyaFW.js';
export const textMode = slug === 'base64-encode-decode';
const beforeLoad = textMode
    ? ['locked', 'left-only', 'right-only', 'left-right', 'right-left', 'erase-left', 'erase-right']
    : ['locked', 'left-only', 'erase-left'];
export const pages = ['en','de','es','fr','pt-br'].map(lang => ({
    lang, path: '/tools/' + (lang === 'en' ? '' : lang + '/') + slug + '.html',
    delays: beforeLoad.map(() => script)
}));
export const cases = beforeLoad.map((id, delay) => ({ id, delay }));
const pairs = textMode
    ? [['café!', 'Y2Fmw6kh'], ['👋', '8J+Riw=='], ['A\nB', 'QQpC'], ['F', 'Rg==']]
    : [['x=6&y=2 +', 'x%3D6%26y%3D2%20%2B'], ['team/plan#1', 'team%2Fplan%231'], ['naïve', 'na%C3%AFve'], ['%20', '%2520']];
for (const [i, pair] of pairs.entries()) {
    cases.push({ id:'forward-'+i, pair }, { id:'back-'+i, pair, back:true });
}
for (const id of ['visit-link','change-after-input','decline-copy', ...(textMode ? ['other-bytes','ending'] : ['symbols'])]) {
    cases.push({ id });
}
const langs = 'ar bg cs da de el en-gb es fa-ir fi fr gl hi hr hu id it ja ko lv ml nb nl pl pt-br pt-pt ro ru sk sr sv tr uk ur zh-cn zh-tw';
for (const code of langs.split(' ')) cases.push({ id:'interface-'+code, code });
