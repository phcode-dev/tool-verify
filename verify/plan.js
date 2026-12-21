export const slug = 'html-editor';
export const pages = ['en','fr','de','es','pt-br'].map(lang => ({
    path:'/tools/' + (lang === 'en' ? '' : lang + '/') + slug + '.html',
    embeddedScripts:true, lang
}));
export const cases = [];
for (const auto of [true,false]) for (const source of ['page','theme','code']) {
    for (const target of ['es','ar']) cases.push({
        id: [auto ? 'live' : 'button', source, target].join('-'), auto, source, target
    });
}
for (const id of [
    'switch-first', 'hold-code', 'result-page', 'download-fit', 'intro', 'continue-editing',
    'short-source', 'on-demand', 'line-number', 'inline-button', 'restrictions', 'local-form',
    'notice', 'time-limit', 'stay', 'reload', 'keep-focus', 'field',
    'bar-s', 'bar-m', 'bar-l', 'reveal-log', 'parse', 'unfinished-run',
    'suggest', 'small-panels', 'desktop-width', 'pocket-width', 'scroll-result', 'live-button',
    'keep-width', 'history', 'download-document',
]) cases.push({ id });
for (const width of [320, 768, 1101, 1280]) {
    const controls = ['Run', 'Download', 'Reset', 'Copy'];
    if (width === 320) controls.push('ConsoleClose');
    for (const control of controls) {
        cases.push({ id: 'layout-ml-' + width + '-' + control, width, control });
    }
}
const languages = 'ar bg cs da de el en-gb es fa-ir fi fr gl hi hr hu id it ja ko lv ml nb nl pl pt-br pt-pt ro ru sk sr sv tr uk ur zh-cn zh-tw';
for (const language of languages.split(' ')) cases.push({ id:'draft-'+language, language });
