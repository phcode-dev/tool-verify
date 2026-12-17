import { pages, cases } from './plan.js';
import { check, waitFor } from './entry.js';
const frame=document.querySelector('iframe');
const value=()=>frame.contentDocument?.querySelector('output')?.value;
const rows=[];
try {
    check((await fetch('/resume/1')).status===409);
    frame.src=pages[0].path;
    for (const [i, test] of cases.entries()) {
        await waitFor(async ()=>(await fetch('/waiting/'+i)).ok);
        await waitFor(()=>value()===['initial','started'][i]);
        check((await fetch('/resume/'+i)).ok);
        await waitFor(()=>value()===['started','ready'][i]);
        check((await fetch('/resume/'+i)).status===409);
        rows.push({id:test.id,status:'pass'});
    }
} catch {
    for (const test of cases.slice(rows.length)) rows.push({id:test.id,status:'sync'});
}
await fetch('/done',{method:'POST',body:JSON.stringify(rows)});
