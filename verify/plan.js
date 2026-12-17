// Use the public language selector as the supported language contract.
const languages = 'en ar bg cs da de el en-gb es fa-ir fi fr gl hi hr hu id it ja ko lv ml nb nl pl pt-br pt-pt ro ru sk sr sv tr uk ur zh-cn zh-tw'.split(' ');
export const pages = ['en', 'fr', 'de', 'pt-br', 'es'].map(lang => ({
    lang, path: '/tools/' + (lang === 'en' ? '' : lang + '/') + 'clip-path-generator.html'
}));

const modulePath = '/assets/builder-tool-clip-path-generator-Bqm1G0Dr.js';
pages[0].delays = [modulePath, modulePath];

const presets = ['diamond', 'arrow', 'triangle', 'star', 'banner', 'hexagon'];
const actions = ['nudge', 'corners', 'grip', 'subdivide', 'capacity', 'local-pictures', 'reject-files',
    'compat-copy', 'manual-copy', 'resize', 'finger-space', 'stacked'];
export const cases = [
    ...presets.flatMap(shape => ['wide', 'square'].map(frame => ({
        id: shape + '-' + frame, values: { shape, frame }
    }))),
    ...actions.map(id => ({ id })),
    ...languages.filter(code => code !== 'en').map(code => ({ id: 'display-' + code, code }))
];

cases.push({ id:'keep-drawing' }, { id:'empty-route' });

// Use a fresh document for each startup check.
cases.unshift({ id:'pending-picker' }, { id:'pending-controls' });
