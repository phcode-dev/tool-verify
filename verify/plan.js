export const languages = [
    'en', 'ar', 'bg', 'cs', 'da', 'de', 'el', 'en-gb', 'es', 'fa-ir', 'fi', 'fr',
    'gl', 'hi', 'hr', 'hu', 'id', 'it', 'ja', 'ko', 'lv', 'ml', 'nb', 'nl', 'pl',
    'pt-br', 'pt-pt', 'ro', 'ru', 'sk', 'sr', 'sv', 'tr', 'uk', 'ur', 'zh-cn', 'zh-tw'
];

export const pages = ['en', 'es', 'pt-br', 'de', 'fr'].map(lang => ({
    lang, path: '/tools/' + (lang === 'en' ? '' : lang + '/') + 'flexbox-generator.html'
}));

// Hold the tool module during three separate visits. The first two use the
// same conflicting edits in opposite order. The third tries the form actions.
const modulePath = '/assets/builder-tool-flexbox-generator-gLrPvGQc.js';
pages[0].delays = [modulePath, modulePath, modulePath];

export const cases = [
    { id: 'p001', slot: 0, edits: [['gap', '39'], ['slider', '24']] },
    { id: 'p002', slot: 1, edits: [['slider', '24'], ['gap', '39']] },
    { id: 'p003', slot: 2, edits: [['gap', '12'], ['slider', '47']], submit: true },
    { id: 'p004', check: 'example' },
    { id: 'p005', check: 'limits' },
    { id: 'p006', check: 'manual' },
    { id: 'p007', check: 'spacing' },
    { id: 'p008', check: 'stylesheet' },
    { id: 'p009', check: 'pending' },
    { id: 'p010', check: 'scroll' },
    { id: 'p011', check: 'reverse' },
    { id: 'p012', check: 'switching' },
    // Each menu group starts in English on a fresh visit. Keep the long-label
    // and right-to-left checks together and spread other scripts across visits.
    { id: 'p013', lang: 'es', codes: ['bg', 'da', 'de', 'en-gb', 'hi', 'id', 'pt-br', 'sk'] },
    { id: 'p014', lang: 'pt-br', codes: ['es', 'fi', 'fr', 'gl', 'hr', 'ja', 'sr', 'sv'] },
    { id: 'p015', lang: 'de', codes: ['hu', 'it', 'ko', 'lv', 'nb', 'tr', 'zh-tw'] },
    { id: 'p016', lang: 'fr', codes: ['nl', 'pl', 'pt-pt', 'ro', 'ru', 'uk', 'zh-cn'] },
    { id: 'p017', codes: ['en', 'ar', 'cs', 'el', 'ml', 'fa-ir', 'ur'] }
];

const scheduled = cases.flatMap(test => test.codes ?? []);
if (scheduled.length !== 37 || new Set(scheduled).size !== 37 ||
        languages.some(code => !scheduled.includes(code))) throw Error('invalid-language-plan');

const mainAxis = ['center', 'space-evenly', 'space-around', 'flex-end', 'space-between', 'flex-start'];
const crossAxis = ['stretch', 'center', 'flex-end', 'flex-start'];
for (const direction of ['column', 'row']) {
    for (const wrap of ['wrap', 'nowrap']) {
        for (const justify of mainAxis) {
            for (const align of crossAxis) {
                for (const gap of ['0', '16']) {
                    const id = 'p' + String(cases.length + 1).padStart(3, '0');
                    cases.push({ id, values: { direction, wrap, justify, align, gap } });
                }
            }
        }
    }
}
