const page = 'html-formatter';
export const bundle = lang => '/strings/translated/pages/tools/' + page + '/' + lang + '.json';
export const pages = ['en', 'de', 'es', 'fr', 'pt-br'].map(locale => ({
    locale,
    path: '/tools/' + (locale === 'en' ? '' : locale + '/') + page + '.html'
}));
// Hold the application, Spanish labels and syntax editor independently.
pages[0].delays = [
    '/assets/builder-tool-html-formatter-ZxEbmJxg.js',
    bundle('es'),
    '/assets/html-formatter-editor-DXDTqBeJ.js'
];

export const cases = [
    'start-in-textarea', 'spanish-feedback', 'advisory-locales', 'help-sections',
    'broken-markup', 'repair-markup', 'preview-once', 'responsive-options'
].map(id => ({ id }));

for (const size of [2, 4, 'tabs']) {
    for (const mark of ['"', "'"]) {
        for (const finished of [true, false]) {
            const style = mark === '"' ? 'double' : 'single';
            const id = ['indent', size, style, finished ? 'closed' : 'open'].join('-');
            cases.push({ id, mark, finished, size });
        }
    }
}
