export const slug = 'css-gradient-generator';
export const pages = ['en', 'es', 'de', 'fr', 'pt-br'].map(locale => ({
    path: '/tools/' + (locale === 'en' ? '' : locale + '/') + 'css-gradient-generator.html',
    locale
}));
pages[0].delays = ['/assets/builder-tool-css-gradient-generator-CL-bF57u.js','/strings/translated/pages/tools/css-gradient-generator/en.json'];
pages.push({ path: '/tools/html-editor.html', embeddedScripts: true });

export const cases = [
    'startup', 'help-loading', 'toggle', 'move-right', 'cut', 'together', 'vary-count', 'flip', 'clean',
    'alpha', 'shorthand', 'partial', 'limits', 'directions', 'centering', 'nudge', 'pull', 'past-end',
    'languages', 'no-clipboard', 'write-fails', 'interrupted-copy', 'no-popup', 'no-session',
    'saved-project', 'separate-tabs', 'events', 'no-reporting'
].map(id => ({id}));
for (const style of ['angle','circle','ellipse']) {
    for (const count of [5,3,2]) {
        for (const fade of [false,true]) {
            for (const send of [false,true]) {
                const id = [style,count,fade ? 'fade' : 'solid',send ? 'page' : 'copy'].join('-');
                cases.push({id,style,count,fade,send});
            }
        }
    }
}
