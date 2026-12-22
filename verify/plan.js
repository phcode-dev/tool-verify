export const pages = [
    { path:'/tools/embedded.html', embeddedScripts:true, documentSamples:true, imageSamples:true },
    { path:'/tools/normal.html' }
];
export const cases = [
    { id:'ordinary-page' }, { id:'isolated-preview' },
    { id:'ordinary-again' }, { id:'runner-scope' },
    { id:'generated-document' }, { id:'picture-requests' }
];

const imports = ['/assets/add.js', '/assets/scale.factor.js'];
pages.push({
    path: '/tools/modules.html',
    workers: ['/assets/module-check.js', ...imports],
    workerImports: { '/assets/module-check.js': imports }
});
cases.push({ id: 'module-graph' });

cases.push({ id:'font-notice' }, { id:'linked-image' }, { id:'deferred-image' }, { id:'changed-swatch' });

cases.push({ id:'jpeg-file' });
