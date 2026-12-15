// Use the public language selector as the supported language contract.
const languages = 'en ar bg cs da de el en-gb es fa-ir fi fr gl hi hr hu id it ja ko lv ml nb nl pl pt-br pt-pt ro ru sk sr sv tr uk ur zh-cn zh-tw'.split(' ');
export const pages = ['en', 'fr', 'de', 'pt-br', 'es'].map(lang => ({
    lang, path: '/tools/' + (lang === 'en' ? '' : lang + '/') + 'box-shadow-generator.html'
}));

// Exercise each combination of direction, edge, expansion, visibility and placement.
const samples = [];
for (const inside of [false, true]) {
    for (const alpha of [50, 0]) {
        for (const x of [-25, 25]) {
            for (const y of [0, -32, 32]) {
                for (const spread of [8, -8]) {
                    for (const blur of [32, 0]) {
                        samples.push({ id: 'shade-' + samples.length, values: [x, y, blur, spread, alpha], inside });
                    }
                }
            }
        }
    }
}

export const journeys = [
    'factory', 'gallery', 'stack', 'capacity', 'pigment', 'limits', 'slider', 'surface',
    'switch', 'disclosures', 'legacy', 'denied', 'interrupted', 'metrics'
];
export const cases = [
    ...samples,
    ...journeys.map(id => ({ id })),
    ...languages.filter(code => code !== 'en').map(code => ({ id: 'language-' + code, code }))
];
