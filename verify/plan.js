export const slug = 'remove-duplicate-lines';
const languages = 'ar bg cs da el en-gb fa-ir fi gl hi hr hu id it ja ko lv ml nb nl pl pt-pt ro ru sk sr sv tr uk ur zh-cn zh-tw'.split(' ');
export const pages = ['en', 'es', 'pt-br', 'de', 'fr'].map(lang => ({
    lang, path: '/tools/' + (lang === 'en' ? '' : lang + '/') + 'remove-duplicate-lines.html'
}));
export const bundles = '/strings/translated/pages/tools/remove-duplicate-lines/';
const modulePath = '/assets/builder-tool-remove-duplicate-lines-CT_Y8W_Z.js';

// Each slot belongs to one navigation. The first visit also holds the language menu.
pages[0].delays = [modulePath, '/strings/translated/languages.json', modulePath, modulePath, bundles + 'fr.json'];

const samples = [];
for (const entry of ['paste', 'file']) {
    for (const mode of ['exact', 'folded']) {
        for (const delimiter of ['LF', 'CR', 'CRLF']) {
            for (const final of ['terminated', 'unterminated']) {
                const id = 'Q' + String(samples.length + 1).padStart(2, '0');
                samples.push({ id, values: { entry, mode, delimiter, final } });
            }
        }
    }
}

export const cases = [
    { id: 'Q30', start: 'links', slot: 0, menu: 1 },
    { id: 'Q25', start: 'picker', slot: 2 },
    { id: 'Q26', start: 'typing', slot: 3 },
    { id: 'Q29', start: 'counts', slot: 4 },
    ...samples,
    { id: 'Q27', check: 'option' },
    { id: 'Q28', check: 'widths' },
    { id: 'Q31', check: 'example' },
    ...pages.map((page, index) => ({
        id: 'Q' + (32 + index), page,
        more: languages.filter((_, i) => i % pages.length === index)
    })),
    { id: 'Q37', check: 'translate' },
    { id: 'Q38', check: 'recovery' },
    { id: 'Q39', check: 'blanks' },
    { id: 'Q40', check: 'spelling' },
    { id: 'Q41', check: 'guide' },
    { id: 'Q42', check: 'change' },
    { id: 'Q43', check: 'size' },
    { id: 'Q44', check: 'pending' },
    { id: 'Q45', check: 'reset' },
    { id: 'Q46', check: 'local' }
];

cases.push({ id: 'open-both-ways' });
