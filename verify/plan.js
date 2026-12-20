export const slug = 'unix-timestamp-converter';
const script = '/assets/tool-timestamp-BfdW_KXr.js';
const opening = ['untouched','calendar-then-number','number-then-calendar','discard-calendar'];
const examples = [
    [-8640000000000000,'-271821-04-20T00:00:00.000Z'],
    [-8640000000000001,null],
    [-1,'1969-12-31T23:59:59.000Z'],
    [0,'1970-01-01T00:00:00.000Z'],
    [8640000000000000,'+275760-09-13T00:00:00.000Z'],
    [8640000000000001,null],
    [1735689600,'2025-01-01T00:00:00.000Z'],
    [1735689600123,'2025-01-01T00:00:00.123Z']
].map(([sample,iso],n) => ({id:'when-'+n,sample,iso}));
const more = ['cutoff','shift-origin'];
export const pages = ['en','es','de','fr','pt-br'].map(lang => ({
    lang, path:'/tools/' + (lang === 'en' ? '' : lang + '/') + slug + '.html',
    delays:opening.map(() => script)
}));
export const cases = [
    ...opening.map((id, delay) => ({ id, delay })), ...examples,
    { id:'direct-language' }, { id:'retain-input' }, ...more.map(id => ({ id })), { id:'copy-refused' }
];
const langs = 'ar bg cs da de el en-gb es fa-ir fi fr gl hi hr hu id it ja ko lv ml nb nl pl pt-br pt-pt ro ru sk sr sv tr uk ur zh-cn zh-tw';
for (const code of langs.split(' ')) cases.push({ id:'interface-'+code, code });
