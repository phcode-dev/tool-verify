export const pages = ['en', 'de', 'es', 'fr', 'pt-br'].map(lang => ({
    lang, path: '/tools/' + (lang === 'en' ? '' : lang + '/') + 'jpg-to-png.html'
}));
pages[0].delays = [];

export const cases = [
    { id:'example' },
    ...['choose', 'drop'].flatMap(method => ['jpg', 'jpeg', 'jfif'].map(extension => ({
        id: method + '-' + extension, method, extension
    }))),
    ...pages.slice(1).map(page => ({ id:'page-' + page.lang, page })),
    ...['narrow', 'switch', 'short', 'batch', 'stop', 'limits', 'privacy'].map(id => ({ id })),
    ...['rotation', 'rotation-local', 'color', 'color-local', 'codec'].map(id => ({ id, imaging:true }))
];
