const worker = '/assets/image-converter-worker-Du7A74x2.js';
const imports = [
    '/assets/image-converter-contract-CzL4jBrJ.js',
    '/assets/canvas-png-pixels-DfUppviy.js',
    '/assets/__vite-browser-external-B9Vix4NB.js',
    '/assets/pdf.image_decoders-DsBcdHEl.js',
    '/assets/jpeg-icc-bZ1EYXfV.js'
];
export const pages = ['en', 'fr', 'de', 'pt-br', 'es'].map(lang => ({
    lang, path: '/tools/' + (lang === 'en' ? '' : lang + '/') + 'jpg-to-png.html',
    workers: [worker, ...imports], workerImports: lang === 'en' ? { [worker]: imports } : undefined
}));
export const cases = [
    ...pages.map(page => ({ id: 'example-' + page.lang, page })),
    ...['browse', 'drop'].flatMap(method => ['jpg','jpeg','jfif'].map(ext => ({
        id: method + '-' + ext, method, ext
    }))),
    ...['translated-buttons','keep-draft','short-display','deduplicate','interrupt','quantity',
        'camera','camera-inline','calibration','calibration-inline','local-data','backup-writer','cover-color'].map(id => ({ id }))
];

// The runner reads its ordered request holds from the first page.
pages[0].delays = ['/strings/translated/pages/tools/jpg-to-png/es.json'];
cases.unshift({ id: 'early-image' });
