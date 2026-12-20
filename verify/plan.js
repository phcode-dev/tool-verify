export const slug = 'case-converter';
const script = '/assets/tool-case-converter-BCsg2bDQ.js';
const opening = ['before', 'typed-name'];
const outputs = { upper:'RIVER STONE', lower:'river stone', sentence:'River stone', capitalized:'River Stone',
    title:'River Stone', camel:'riverStone', pascal:'RiverStone', snake:'river_stone', constant:'RIVER_STONE', kebab:'river-stone' };
const examples = Object.entries(outputs).map(([mode,sample]) => ({ id:'change-'+mode, mode, sample }));
const more = ['change-rules'];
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
