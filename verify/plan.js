export const slug = 'html-to-markdown';
export const pages = ['en', 'fr', 'de', 'pt-br', 'es'].map(lang => ({
    delays: Array(4).fill('/assets/builder-tool-html-to-markdown-CyHwJxUY.js'), lang, path: '/tools/' + (lang === 'en' ? '' : lang + '/') + 'html-to-markdown.html'
}));

const actions = [
    'recipe', 'article', 'multilingual', 'shortcut', 'switch-export', 'inert-media', 'invalid-input',
    'guide', 'tabs', 'native-fields', 'captions', 'table-size', 'cancel', 'guide-grid',
    'long-page', 'compact', 'preview', 'spacers', 'badge', 'catalog', 'spans',
    'candidate', 'jump', 'fence', 'numbering', 'nine-digits', 'literals', 'checklist',
    'line-break', 'tooltips', 'keep-edits', 'deferred-file', 'image-addresses',
    'resolve', 'symbols', 'live-switch', 'retry', 'newer-file', 'restore',
    'translated-pages', 'change-language', 'pause-first'
];
export const cases = [
    ...['compose', 'html', 'htm'].flatMap(via => ['title', 'path'].map(kind => ({
        id: via + '-' + kind, via, kind
    }))),
    ...actions.map(id => ({ id }))
];

// Check the first interaction on a fresh document before any other case.
cases.unshift({ id:'pending-picker' });

cases.splice(1, 0, { id: 'revise-at-load' });


// Allow only reviewed workers from this page on the snapshot server.
for (const route of pages) route.workers = ["/assets/html-to-markdown-worker-B-LCVmwM.js","/assets/markdown-render-worker-B8nlClhF.js"];

pages[0].delays.push({ missing: '/assets/markdown-code-editor-Duo6RoTM.js' });
cases.unshift(cases.splice(cases.findIndex(row => row.id === 'native-fields'), 1)[0]);

cases.push({ id: 'open-both-ways' });
