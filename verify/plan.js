// Use the public language selector as the supported language contract.
const languages = 'en ar bg cs da de el en-gb es fa-ir fi fr gl hi hr hu id it ja ko lv ml nb nl pl pt-br pt-pt ro ru sk sr sv tr uk ur zh-cn zh-tw'.split(' ');
export const pages = ['en', 'fr', 'de', 'pt-br', 'es'].map(lang => ({
    lang, path: '/tools/' + (lang === 'en' ? '' : lang + '/') + 'px-to-rem.html'
}));

// Sample each input style in both directions. The suite also exercises the
// edges of the supported ranges and the half-way rounding rule separately.
const samples = [];
for (const from of ['rem', 'px']) {
    for (const base of ['16', '24', '12.5']) {
        for (const text of ['0', '18', '-2.75', '.375', '3.141593']) {
            for (const suffix of [true, false]) {
                samples.push({ id: 'convert-' + samples.length, values: { from, base, text, suffix } });
            }
        }
    }
}

const paths = ['start', 'direction', 'chart', 'comma', 'keypads', 'halves', 'length', 'base',
    'repair', 'legacy', 'denied', 'interrupt', 'focus', 'widths'];
export const cases = [
    ...samples,
    ...paths.map(id => ({ id })),
    ...languages.filter(code => code !== 'en').map(code => ({ id: 'language-' + code, code }))
];
