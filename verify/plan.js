export const slug = 'html-table-generator';
export const pages = ['en','es','fr','de','pt-br'].map(lang => ({
    lang, path: '/tools/' + (lang === 'en' ? '' : lang + '/') + slug + '.html',
    delays: Array(2).fill('/assets/builder-tool-html-table-generator-BAtWqGwe.js')
}));
export const cases = [
    { id:'start-upload', pause:0 }, { id:'start-grid', pause:1 }
];
for (let n = 0; n < 64; n++) {
    const mode = ['file','tabs','titles','side','colors','legend'].filter((_,bit) => n & (1 << bit));
    cases.push({ id:'sheet-' + (mode.join('-') || 'plain'), mode });
}
for (const key of [
    'tour', 'angle-brackets', 'scripts-and-symbols', 'two-lines', 'prices', 'sparse',
    'windows', 'jagged', 'unfinished', 'tall', 'oversize', 'long',
    'many', 'discard', 'late-write', 'no-permission', 'big-snippet', 'small-window',
    'side-headings', 'switch', 'rotation', 'recover', 'alter', 'multi-dot',
    'replace', 'focus', 'open-saved', 'unclear', 'by-extension', 'drop-here',
    'drop-away', 'drop-write', 'after-discard', 'erase-paste', 'drop-rows', 'drop-title',
    'drop-tab', 'drop-discard', 'message-order',
]) cases.push({ id:key });
const choices = 'ar bg cs da de el en-gb es fa-ir fi fr gl hi hr hu id it ja ko lv ml nb nl pl pt-br pt-pt ro ru sk sr sv tr uk ur zh-cn zh-tw';
for (const lang of choices.split(' ')) cases.push({ id:'in-'+lang, lang });
