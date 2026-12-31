export const slug = 'css-animation-generator';
export const pages = [
    {
        "path": "/tools/css-animation-generator.html",
        "module": "/assets/builder-tool-css-animation-generator-BaFusCe4.js"
    },
    {
        "path": "/tools/es/css-animation-generator.html",
        "locale": "es"
    },
    {
        "path": "/tools/de/css-animation-generator.html",
        "locale": "de"
    },
    {
        "path": "/tools/fr/css-animation-generator.html",
        "locale": "fr"
    },
    {
        "path": "/tools/pt-br/css-animation-generator.html",
        "locale": "pt-br"
    }
];
pages.push({ path:'/tools/html-editor.html', embeddedScripts:true });
const checks = ['boot','quiet','scale','curves','clock','restore','dimensions','switch','denied',
    'missing','overlap','project','closed','telemetry'];
export const cases = checks.map(id => ({id}));
let index = 0;
for (const repeat of [true, false]) {
    for (const name of ['bounce','pulse','reveal','spin','zoom-in','slide-up']) {
        for (const timing of ['ease-out','linear']) {
            cases.push({id:'motion-' + ++index, name, timing, repeat});
        }
    }
}
