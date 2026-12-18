// Public entry points and the additional languages offered in the menu.
export const pages = ['en', 'fr', 'de', 'pt-br', 'es'].map(lang => ({
    module: '/assets/builder-tool-aspect-ratio-calculator-5jPFIlg-.js', lang, path: '/tools/' + (lang === 'en' ? '' : lang + '/') + 'aspect-ratio-calculator.html'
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
