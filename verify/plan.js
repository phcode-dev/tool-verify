export const slug = 'color-picker';
const app = '/assets/tool-color-picker-DHx3sbwL.js';
const words = '/strings/translated/pages/tools/' + slug + '/en.json';
export const pages = ['en', 'es', 'de', 'fr', 'pt-br'].map(lang => ({
    path: '/tools/' + (lang === 'en' ? '' : lang + '/') + slug + '.html',
    lang,
    delays: [app, words, app, words, ...Array(8).fill(words)]
}));

const pending = ["paused-entry","before-slider","replace-code","two-digits","start-over","finish-rgb","finish-hsl","prefer-code","prefer-triplet","cursor-position"];
export const cases = pending.map((id, step) => ({id, step}));
for (const input of ['code', 'triplet', 'hue']) {
    for (const opacity of ['full', 'zero']) {
        for (const background of ['light', 'dark']) {
            cases.push({id: [input, opacity, background].join('-'), input, opacity, background});
        }
    }
}
for (const id of ["route-unused","keep-working","help-recovery","paper-only","fade-restore","compare-restore","replace-hue"]) cases.push({id});
