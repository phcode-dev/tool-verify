export const slug = 'html-cleaner';
const first = ['o','o','t','ot','otx','to'];
const delays = first.map(() => '/assets/builder-tool-html-cleaner-azelFIYl.js');
delays.push({missing:'/assets/markdown-code-editor-D_6W7oxj.js'}, {missing:'/assets/html-cleaner-worker-Bt7IqYQJ.js'}, '/strings/translated/pages/tools/'+slug+'/ar.json');
delays.push(delays[6].missing);
export const pages = ['en','de','es','fr','pt-br'].map(lang => ({
    lang, path:'/tools/'+(lang === 'en' ? '' : lang+'/')+slug+'.html',
    workers:['/assets/html-cleaner-worker-Bt7IqYQJ.js'], delays
}));
const orderNames = ['pick','entry-position','write','load-then-write','erase','pick-last'];
export const cases = first.map((order,slot) => ({id:orderNames[slot], order, slot}));
cases.splice(1,0,{id:'parser-retry'},{id:'no-highlighter'});

for (const full of [false,true]) {
    for (const fromDisk of [false,true]) {
        for (let flags=0;flags<16;flags++) {
            const id = [full ? 'recipe' : 'serving',fromDisk ? 'file' : 'text',flags].join('-');
            cases.push({id,full,fromDisk,flags});
        }
    }
}
for (const id of [
    'tour','visibility','keep-code','no-text','paint','groups','wrap','notes','trim-all',
    'depth','access','encoded','sample-js','quoted','inactive','cells','formula','partial',
    'unicode','too-many','exact','read-race','keep-name','second-visit','remove','dirty',
    'denied','save','long','landscape','keys','scroll','to-spanish','answers','isolated'
]) cases.push({id});
for (const locale of ["ar","bg","cs","da","de","el","en-gb","es","fa-ir","fi","fr","gl","hi","hr","hu","id","it","ja","ko","lv","ml","nb","nl","pl","pt-br","pt-pt","ro","ru","sk","sr","sv","tr","uk","ur","zh-cn","zh-tw"]) cases.push({id:'select-'+locale,locale});
