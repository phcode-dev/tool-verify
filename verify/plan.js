export const slug = 'sql-formatter';
const script = '/assets/tool-sql-formatter-DzVr06wU.js';
const opening = ['before','start-sql','discard-early','during-mount','typing-without-color'];
const examples = [];
for (const sample of ['sql','mysql','mariadb','postgresql','sqlite','transactsql','plsql','bigquery','snowflake','redshift']) {
    for (const spaces of ['2','4']) examples.push({ id:sample+'-'+spaces, sample, spaces });
}
const more = ['discard-pending','dialect-toggle','forget-history','smaller-indent'];
export const pages = ['en','es','de','fr','pt-br'].map(lang => ({
    lang, path:'/tools/' + (lang === 'en' ? '' : lang + '/') + slug + '.html',
    delays:[script,script,script,...opening.map(() => '/assets/sql-code-editor-DlDhfuHo.js')]
}));
export const cases = [
    ...opening.map((id, delay) => ({ id, delay })), ...examples,
    { id:'direct-language' }, { id:'retain-input' }, ...more.map(id => ({ id })), { id:'copy-refused' }
];
const langs = 'ar bg cs da de el en-gb es fa-ir fi fr gl hi hr hu id it ja ko lv ml nb nl pl pt-br pt-pt ro ru sk sr sv tr uk ur zh-cn zh-tw';
for (const code of langs.split(' ')) cases.push({ id:'interface-'+code, code });
