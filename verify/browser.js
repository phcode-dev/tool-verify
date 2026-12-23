import {cases} from './plan.js';
import {open} from './entry.js';
import {exercise,readyPicture} from './journeys.js';
import {translated} from './locales.js';
const frame=document.querySelector('iframe');
let visit, cached;
async function check(item, timing) {
    if(item.locale) {
        if(!visit) {
            visit=await open(frame,undefined,340,timing);
            cached=await readyPicture(visit);
        }
        await translated(visit,item.locale,cached);
    } else {
        const ui=await open(frame,item.page,item.id==='compact'?320:390,timing);
        await exercise(ui,item);
    }
}
const results=[];
for(const item of cases) {
    let timer, status='pass';
    const timing={};
    try {
        await Promise.race([check(item,timing),new Promise((_,reject)=>{
            timer=setTimeout(()=>reject(Error('timeout')),30000);
        })]);
    } catch(error) {
        status=error?.message && error.message!=='pass'?error.message:'browser';
    } finally { clearTimeout(timer); }
    results.push({id:item.id,status,...(timing.state?{timing}:{})});
    if(status==='timeout') break;
    if(results.length===1 || results.length%8===0 || results.length===cases.length) await fetch('/progress/'+results.length);
}
await fetch('/done',{method:'POST',body:JSON.stringify(results)});
