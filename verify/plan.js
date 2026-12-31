export const slug = 'aspect-ratio-calculator';
// Public entry points and the additional languages offered in the menu.
export const pages = ['en', 'fr', 'de', 'pt-br', 'es'].map(lang => ({
    module: '/assets/builder-tool-aspect-ratio-calculator-C-2cuoA5.js', lang, path: '/tools/' + (lang === 'en' ? '' : lang + '/') + 'aspect-ratio-calculator.html'
}));
const translations = 'ar bg cs da de el en-gb es fa-ir fi fr gl hi hr hu id it ja ko lv ml nb nl pl pt-br pt-pt ro ru sk sr sv tr uk ur zh-cn zh-tw'.split(' ');

const actions = [
    'quick-start', 'turn-photo', 'fit-picture', 'all-buttons', 'pixel-ties', 'pixel-ceiling', 'digit-scripts',
    'broken-original', 'broken-scale', 'camera-axes', 'keep-photo', 'upload-bounds', 'slow-picture',
    'legacy-write', 'select-to-copy', 'focus-order', 'reflow', 'stay-local'
];

export const cases = [];
for (const [a, b] of [[16, 9], [4, 5], [3, 2]]) {
    for (const entry of ['fields', 'button', 'jpeg', 'webp', 'png']) {
        for (const side of ['Width', 'Height']) {
            for (const add of [0, 1]) {
                cases.push({
                    id: [entry, a + 'by' + b, side.toLowerCase(), add ? 'plus-one' : 'multiple'].join('-'),
                    scale: { entry, a, b, side, add }
                });
            }
        }
    }
}
for (const id of actions) cases.push({ id });
for (const code of translations) cases.push({ id: 'interface-' + code, code });

// Check the first interaction on a fresh document before any other case.
cases.unshift({ id:'pending-picker' });

cases.push({ id: 'open-both-ways' });

pages[0].delays = [pages[0].module];

{
    const slot = pages[0].delays.length;
    pages[0].delays.push('/strings/translated/pages/tools/aspect-ratio-calculator/es.json');
    cases.splice(1, 0, { id:'restore-rule', copy:{ slot, path:'/tools/es/aspect-ratio-calculator.html',
        button:'ratioCopyCss', expected:'aspect-ratio: 4 / 3;', result:'ratioCss', status:'ratioStatus',
        message:'ratioBlocked', input:'ratioWidth', value:'1440' } });
}

{
    const slot = pages[0].delays.length;
    pages[0].delays.push('/strings/translated/pages/tools/aspect-ratio-calculator/fr.json');
    cases.splice(2, 0, { id:'restore-pixels', copy:{ slot, path:'/tools/fr/aspect-ratio-calculator.html',
        button:'ratioCopySize', expected:'960 × 540 px', result:'ratioSize', status:'ratioStatus',
        message:'ratioBlocked', input:'ratioNewWidth', value:'960' } });
}

// All sixty sizing edits share a document. Only independent visits that
// open their own page may start another Safari session.
for (const [i, item] of cases.entries()) {
    if (item.id === actions[0] || item.id === actions[9] ||
        (item.code && translations.indexOf(item.code) % 12 === 0)) {
        cases[i] = { ...item, freshSafari: true };
    }
}
