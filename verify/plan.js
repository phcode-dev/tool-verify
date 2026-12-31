export const slug = 'alphabetize-list';
export const pages = ['en', 'es', 'pt-br', 'de', 'fr'].map(lang => ({
    lang, path: '/tools/' + (lang === 'en' ? '' : lang + '/') + 'alphabetize-list.html'
}));
export const bundles = '/strings/translated/pages/tools/alphabetize-list/';
const modulePath = '/assets/builder-tool-alphabetize-list-D_fn66VV.js';
pages[0].delays = ['/strings/translated/languages.json', modulePath, modulePath, modulePath];

const combinations = [];
for (const source of ['text', 'file']) {
    for (const direction of ['asc', 'desc']) {
        for (const lineBreak of ['LF', 'CR', 'CRLF']) {
            for (const digits of ['short', 'extended']) {
                const id = 'A' + String(1 + combinations.length).padStart(2, '0');
                combinations.push({ id, values: { source, direction, lineBreak, digits } });
            }
        }
    }
}

export const cases = [
    { id: 'A41', start: 'menu', slot: 0 },
    { id: 'A39', start: 'picker', slot: 2 },
    { id: 'A40', start: 'typing', slot: 3 },
    ...combinations,
    { id: 'A25', check: 'sample' },
    { id: 'A26', check: 'instructions' },
    { id: 'A27', check: 'translations' },
    { id: 'A28', check: 'spelling' },
    { id: 'A29', check: 'equalKeys' },
    { id: 'A30', check: 'bytes' },
    { id: 'A31', check: 'events' },
    { id: 'A32', check: 'local' },
    { id: 'A33', check: 'select' },
    { id: 'A34', check: 'limits' },
    { id: 'A35', check: 'delay' },
    { id: 'A36', check: 'names' },
    { id: 'A37', check: 'widths' },
    { id: 'A38', check: 'languages' },
    { id: 'A42', check: 'direction' },
    { id: 'A43', check: 'targets' },
    { id: 'A44', check: 'lengths' },
    { id: 'A45', check: 'replace' },
    { id: 'A46', check: 'recovery' }
];

cases.push({ id: 'open-both-ways' });
