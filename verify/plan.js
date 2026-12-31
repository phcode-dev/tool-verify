// One direction is served in each run.
export const slug = 'csv-to-json';
const app = '/assets/tool-csv-json-BekQjDRl.js';
const editor = '/assets/json-code-editor-CT8081VE.js';
export const toJson = slug === 'csv-to-json';
export const pages = ['en','es','de','pt-br','fr'].map(lang => ({
    lang, path: '/tools/' + (lang === 'en' ? '' : lang + '/') + slug + '.html',
    delays: [app, editor, app, app, app, '/strings/translated/pages/tools/' + slug + '/es.json']
}));
export const cases = [
    { id:'welcome-file' }, { id:'plain-input' }, { id:'edit-order' }, { id:'early-actions' }
];
for (const entry of ['paste','choose','drop']) {
    for (const delimiter of ['comma','semicolon','tab']) {
        for (const style of toJson ? ['flat','objects','numbers','deep'] : ['split','keep']) {
            cases.push({ id:[entry,delimiter,style].join('-'), entry, delimiter, style });
        }
    }
}

for (const id of [
    'reverse-choice','keep-language','clean-navigation','form-edges','import-errors',
    'delayed-import','select-format','start-over','repair','copy-declined','help-and-files',
    'data-boundary','distinct-columns','preserve-arrays','save-as','preview-boundary'
]) cases.push({ id });
const languages = 'ar bg cs da de el en-gb es fa-ir fi fr gl hi hr hu id it ja ko lv ml nb nl pl pt-br pt-pt ro ru sk sr sv tr uk ur zh-cn zh-tw';
for (const code of languages.split(' ')) cases.push({ id:'locale-' + code, code });

cases.push({ id: 'open-both-ways' });

// Keep the delayed launches together and reuse one page for the full input matrix.
// Each following group starts with an independent visit.
const locales = languages.split(' ');
for (const item of cases) {
    if (item.id === 'reverse-choice' || item.id === 'repair' ||
        (item.code && locales.indexOf(item.code) % 10 === 0)) {
        item.freshSafari = true;
    }
}
