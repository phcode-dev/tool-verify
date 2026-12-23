const slug = 'find-and-replace';
export const bundles = '/strings/translated/pages/tools/' + slug + '/';
export const pages = ['en','es','pt-br','de','fr'].map(lang => ({
    lang, path: '/tools/' + (lang === 'en' ? '' : lang + '/') + slug + '.html'
}));
const entry = '/assets/builder-tool-find-and-replace-tkyXk9AW.js';
pages[0].delays = [entry, entry, bundles + 'fr.json'];
export const cases = [];
const add = (action, args = {}) => cases.push({ id:'r' + String(cases.length + 1).padStart(2, '0'), action, ...args });
add('picker', { slot:0 });
add('typing', { slot:1 });
add('counts', { slot:2 });
for (const via of ['paste','file','drop']) {
    for (const exact of [true,false]) {
        for (const once of [true,false]) {
            for (const change of ['symbol','delete','split']) add('sample', { via, exact, once, change });
        }
    }
}
for (const action of ['starter','punctuation','separators','erase','languages','race','invalid','size',
    'answers','retry','capacity','drag','labels','bidi','snippet','local']) add(action);
