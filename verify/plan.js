export const pages = [{ lang: 'en', path: '/tools/svg-to-png.html', module: '/assets/builder-tool-svg-to-png-C2bUHa1Z.js' }];

const paths = ['clipboard', 'picker', 'drag'];
const interactions = [
    'sample-art', 'switch-paper', 'change-drawing', 'keep-last-picture', 'mixed-markup',
    'legacy-drawing', 'drop-zone', 'raster-input', 'empty-workspace', 'pixel-limits', 'focus-cycle'
];

export const cases = [
    ...paths.flatMap(path => ['clear', 'paper'].flatMap(surface => ['original', 'double'].map(scale => ({
        id: [path, surface, scale].join('-'), path, paper: surface === 'paper', width: scale === 'double' ? 128 : 64
    })))),
    ...interactions.map(id => ({ id }))
];

// Check the first interaction on a fresh document before any other case.
cases.unshift({ id:'pending-picker' });
