export const slug = 'xml-formatter';
const app = '/assets/tool-xml-formatter-D0MCQNFE.js', editor = '/assets/xml-code-editor-xje8CliB.js';
export const pages = ['en','es','de','pt-br','fr'].map(lang => ({
    lang, path: '/tools/' + (lang === 'en' ? '' : lang + '/') + slug + '.html',
    delays: [app, editor, app, app, app, '/strings/translated/pages/tools/' + slug + '/es.json']
}));
export const cases = [
    { id:'first-selection' }, { id:'plain-fields' }, { id:'supersede' }, { id:'unready' },
    { id:'slow-messages' }
];
for (const entry of ['paste','choose','drop']) {
    for (const columns of [2,4]) {
        for (const style of ['expand','reduce']) cases.push({
            id: [entry, columns, style].join('-'), entry, columns, style
        });
    }
}
for (const id of [
    'sample','spacing','translate','navigate','keep-good-file','copy-refused','overtake',
    'roundtrip','repair','landscape'
]) cases.push({ id });
const languages = 'ar bg cs da de el en-gb es fa-ir fi fr gl hi hr hu id it ja ko lv ml nb nl pl pt-br pt-pt ro ru sk sr sv tr uk ur zh-cn zh-tw';
for (const code of languages.split(' ')) cases.push({ id:'locale-' + code, code });

cases.push({ id: 'open-both-ways' });

// Each of these cases opens a new page. Give Safari a fresh session
// around the five-page example tour. Keep edits, language changes and
// the complete sequence of file replacements within their own visits.
for (const item of cases) {
    if (['sample', 'spacing', 'open-both-ways'].includes(item.id)) item.freshSafari = true;
}
