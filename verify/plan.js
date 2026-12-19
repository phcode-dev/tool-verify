const app = '/assets/tool-json-formatter-njeLlJL5.js';
const editor = '/assets/json-code-editor-CFvGZkVZ.js';
export const pages = ['en','es','fr','de','pt-br'].map(lang => ({
    lang, path: '/tools/' + (lang === 'en' ? '' : lang + '/') + 'json-formatter.html',
    delays: [app, editor, app, app, app, '/strings/translated/pages/tools/json-formatter/es.json']
}));
export const cases = [
    { id:'welcome-file' }, { id:'plain-input' }, { id:'edit-order' }, { id:'early-actions' }
];
for (const entry of ['paste','choose','drop']) {
    for (const action of ['pretty','check','compact']) {
        for (const spacing of action === 'compact' ? ['2'] : ['2','3','4','tab']) {
            cases.push({ id:[entry,action,spacing].join('-'), entry, action, spacing });
        }
    }
}
const steps = [
    'view-boundary','keep-selection','translate-open','swivel','bad-import','read-settings',
    'clear-start-over','path-ambiguity','save-exact','repair-typo','outside-window',
    'depth-limit','worker-unavailable','copy-declined','key-navigation','help-and-files',
    'data-boundary','load-denied','superseded','clean-navigation'
];
for (const id of steps) cases.push({ id });
const languages = 'ar bg cs da de el en-gb es fa-ir fi fr gl hi hr hu id it ja ko lv ml nb nl pl pt-br pt-pt ro ru sk sr sv tr uk ur zh-cn zh-tw';
for (const code of languages.split(' ')) cases.push({ id:'locale-' + code, code });
