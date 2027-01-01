import {cases} from './plan.js';
import {open} from './entry.js';
import {exercise} from './journeys.js';
import {selectedResult,translated} from './locales.js';
import {CheckFailure} from './controls.js';

const frame=document.querySelector('iframe');
let visit,drafts;
async function check(item,timing) {
    if (item.group==='early-drop') {
        for (const [first,hold] of [['Original',8],['Changed',9]]) {
            const route={group:'early',drop:true,hold,first};
            const view=await open(frame,route,timing);
            await exercise(view,route);
        }
    } else if (item.locale) {
        if (!visit) {
            visit=await open(frame,item,timing);
            drafts=await selectedResult(visit);
        }
        await translated(visit,item.locale,drafts);
    } else {
        await exercise(await open(frame,item,timing),item);
    }
}

const range=document.querySelector('meta[name="range"]')?.content;
const [start,stop]=range?range.split(',').map(Number):[0,cases.length];
if(!Number.isInteger(start)||!Number.isInteger(stop)||start<0||stop>cases.length||start>=stop) throw Error('bad interval');
const segment=cases.slice(start,stop);
const results=[];
for (const item of segment) {
    let timer,status='pass';
    const timing={};
    try {
        await Promise.race([check(item,timing),new Promise((_,reject)=>{
            timer=setTimeout(()=>reject(new CheckFailure('timeout')),30000);
        })]);
    } catch (error) {
        status=error instanceof CheckFailure ? error.message : 'browser';
    } finally { clearTimeout(timer); }
    results.push({id:item.id,status,...(timing.state?{timing}:{})});
    if (status==='timeout') break;
    if (results.length===1 || results.length%8===0 || results.length===segment.length) {
        await fetch('/progress/'+(start+results.length));
    }
}
await fetch('/done',{method:'POST',body:JSON.stringify(results)});

