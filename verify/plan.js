export const slug = 'px-to-rem';
// Use the public language selector as the supported language contract.
const languages = 'en ar bg cs da de el en-gb es fa-ir fi fr gl hi hr hu id it ja ko lv ml nb nl pl pt-br pt-pt ro ru sk sr sv tr uk ur zh-cn zh-tw'.split(' ');
export const pages = ['en', 'fr', 'de', 'pt-br', 'es'].map(lang => ({
    lang, path: '/tools/' + (lang === 'en' ? '' : lang + '/') + 'px-to-rem.html'
}));

// Each visit starts with a fresh document and its own pending module request.
const starts = [
    { id: 'startup-rem', visits: [
        { edits: [['rem', '2.625']], css: '42px' }
    ] },
    { id: 'startup-order', visits: [
        { edits: [['px', '33'], ['rem', '1.75'], ['root', '20']], css: '35px' },
        { edits: [['rem', '1.75'], ['px', '33'], ['root', '20']], css: '1.65rem' }
    ] },
    { id: 'startup-repair', visits: [
        { edits: [['rem', '16px']], repair: ['rem', '2.25'], css: '36px' },
        { edits: [['px', '29'], ['rem', '']], repair: ['rem', '1.75'], css: '28px' },
        { edits: [['rem', '2.75'], ['root', '0']], repair: ['root', '20'], css: '55px' }
    ] },
    { id: 'startup-actions', visits: [
        { edits: [['root', '20']], actions: true, css: '1.2rem' }
    ] }
];
pages[0].delays = [];
for (const { visits } of starts) {
    for (const visit of visits) {
        visit.slot = pages[0].delays.length;
        pages[0].delays.push('/assets/builder-tool-px-to-rem-CtfStZ2q.js');
    }
}

// Sample each input style in both directions. The suite also exercises the
// edges of the supported ranges and the half-way rounding rule separately.
const samples = [];
for (const from of ['rem', 'px']) {
    for (const base of ['16', '20', '17.5']) {
        for (const text of ['0', '24', '-1.25', '.125', '1.000001']) {
            for (const suffix of [true, false]) {
                samples.push({ id: 'convert-' + samples.length, values: { from, base, text, suffix } });
            }
        }
    }
}

const paths = ['start', 'direction', 'chart', 'comma', 'keypads', 'halves', 'length', 'base',
    'repair', 'legacy', 'denied', 'interrupt', 'focus', 'widths'];
export const cases = [
    ...starts,
    ...samples,
    ...paths.map(id => ({ id })),
    ...languages.filter(code => code !== 'en').map(code => ({ id: 'language-' + code, code }))
];

{
    const slot = pages[0].delays.length;
    pages[0].delays.push('/strings/translated/pages/tools/px-to-rem/es.json');
    cases.splice(4, 0, { id:'restore-unit', copy:{ slot, path:'/tools/es/px-to-rem.html',
        button:'copyValue', expected:'2.75rem', result:'cssValue', status:'conversionStatus',
        message:'selectMessage', input:'pxValue', value:'44' } });
}

// Keep all linked edits, startup holds, numeric sweeps and reload checks
// together. Each boundary below starts a separate page with its own input.
const firstLocale = cases.findIndex(item => item.code);
for (let i = 0; i < cases.length; i++) {
    if (['convert-0', 'start', 'length', 'focus'].includes(cases[i].id) ||
        (i >= firstLocale && (i - firstLocale) % 7 === 0)) {
        cases[i].freshSafari = true;
    }
}
