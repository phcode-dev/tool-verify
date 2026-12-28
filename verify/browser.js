import {cases} from './plan.js';
import {visit,check as expect} from './controls.js';
import {inspectFocus} from './locales.js';
import {fileFor,verifyExport} from './entry.js';
import {exercise} from './journeys.js';
const frame = document.querySelector('iframe');
let sample;
async function check(item) {
    const stall=['copy-while-loading','choose-while-loading'].indexOf(item.id);
    if (stall!==-1) return inspectFocus(frame,await visit(frame,stall+1,stall),stall);
    if (item.kind) {
        if (!sample) {
            sample=await visit(frame);
            for (const name of ['SizeSelect','HarmonySelect']) {
                const rect=sample.by(name).getBoundingClientRect();
                expect(rect.width>=44 && rect.height>=44,'bounds');
            }
            sample.set('BaseInput','#5E329A','input');
        }
        sample.set('SizeSelect',item.count);
        sample.format(item.kind);
        expect(sample.read().colors[0]==='#5E329A');
        verifyExport(sample,item.count,item.kind);
        return fileFor(sample,item.kind);
    }
    return exercise(frame, await visit(frame), item.id);
}

const results = [];
for (const item of cases) {
    let timer, status = 'pass';
    try {
        await Promise.race([check(item), new Promise((_, reject) => {
            timer = setTimeout(() => reject(Error('timeout')), 30000);
        })]);
    } catch (error) {
        status = error?.message && error.message !== 'pass' ? error.message : 'browser';
    } finally {
        clearTimeout(timer);
    }
    results.push({ id: item.id, status });
    if (status === 'timeout') break;
    if (results.length % 12 === 0) await fetch('/progress/' + results.length);
}
await fetch('/done', { method: 'POST', body: JSON.stringify(results) });
