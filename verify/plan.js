const slug = 'lorem-ipsum-generator';
export const bundle = locale => '/strings/translated/pages/tools/' + slug + '/' + locale + '.json';
export const pages = ['en', 'pt-br', 'es', 'fr', 'de'].map(locale => ({
    locale,
    path: '/tools/' + (locale === 'en' ? '' : locale + '/') + slug + '.html'
}));
pages[0].delays = ['/assets/tool-lorem-ipsum-CRbM8pqz.js', bundle('pt-br'), bundle('es')];

export const cases = [
    'startup', 'before-dictionary', 'static-menu', 'number-errors', 'hundred',
    'empty-field', 'blocked-copy', 'late-rejection', 'keep-selection', 'fresh-page',
    'names', 'narrow-screen', 'help-groups', 'sample-instructions'
].map(id => ({ id }));
for (const unit of ['words', 'sentences', 'paragraphs']) {
    for (const size of [1, 5, 100]) {
        for (const fixed of [true, false]) {
            cases.push({ id: [unit, size, fixed ? 'standard' : 'varied'].join('-'), unit, size, fixed });
        }
    }
}
