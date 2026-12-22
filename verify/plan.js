export const slug = 'html-decoder';
const first = ['o','t','ot','otx','to'];
const delays = first.map(() => '/assets/builder-tool-html-decoder-BtDNfu5P.js');
delays.push({missing:'/assets/markdown-code-editor-D_6W7oxj.js'}, '/strings/translated/pages/tools/'+slug+'/ar.json');
export const pages = ['en','de','es','fr','pt-br'].map(lang => ({
    lang, path:'/tools/'+(lang === 'en' ? '' : lang+'/')+slug+'.html', delays
}));
const orderNames = ['pick','write','load-then-write','erase','pick-last'];
export const cases = first.map((order,slot) => ({id:orderNames[slot],order,slot}));
cases.splice(1,0,{id:'no-highlighter'});

for (const source of ['clipboard','note','source','page']) {
    for (const direction of ['read','write']) {
        for (const style of ['symbols','codes','world','tag']) {
            cases.push({id:[source,direction,style].join('-'),source,direction,style});
        }
    }
}
for (const id of [
    'tour','both-ways','boundary','numbers','twice','marks','spaces','literal','comments',
    'initial','suffix','unknown','empty','binary','excess','maximum','larger','racing',
    'discard','drop','remove','outdated','denied','save','long','rotate','focus','read',
    'translate','answers','inert'
]) cases.push({id});
for (const locale of ["ar","bg","cs","da","de","el","en-gb","es","fa-ir","fi","fr","gl","hi","hr","hu","id","it","ja","ko","lv","ml","nb","nl","pl","pt-br","pt-pt","ro","ru","sk","sr","sv","tr","uk","ur","zh-cn","zh-tw"]) cases.push({id:'select-'+locale,locale});
