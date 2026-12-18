const slug = 'uuid-generator';
export const bundle = locale => '/strings/translated/pages/tools/' + slug + '/' + locale + '.json';
export const pages = ['en', 'pt-br', 'es', 'fr', 'de'].map(locale => ({
    locale,
    path: '/tools/' + (locale === 'en' ? '' : locale + '/') + slug + '.html'
}));
pages[0].delays = [bundle('pt-br'), bundle('es'), '/assets/tool-uuid-5zWs94Yy.js'];

export const cases = [
    'first-batch', 'menu-during-startup', 'copy-at-launch', 'copied-example', 'quantity-notation', 'reject-bad-input',
    'change-appearance', 'independent-buttons', 'copy-and-reset', 'permission-error',
    'expired-request', 'small-screen', 'random-bytes', 'translated-sections'
].map(id => ({ id }));
for (const size of [1, 10, 100]) {
    for (const uppercase of [false, true]) {
        for (const compact of [false, true]) {
            const id = ['generate', size, uppercase ? 'caps' : 'lower', compact ? 'plain' : 'grouped'].join('-');
            cases.push({ id, size, uppercase, compact });
        }
    }
}
