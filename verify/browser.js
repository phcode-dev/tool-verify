import { pages, cases } from './plan.js';
const frame = document.querySelector('iframe');
async function visit(page) {
    await new Promise(resolve => {
        frame.onload = resolve;
        frame.src = page.path;
    });
    if (frame.contentWindow.location.pathname !== page.path) throw Error('navigation');
}
function calculate(path) {
    return new Promise(resolve => {
        let worker;
        try {
            worker = new frame.contentWindow.Worker(path, { type: 'module' });
        } catch (error) {
            if (error.name === 'SecurityError') resolve('blocked');
            else throw error;
            return;
        }
        worker.onmessage = event => { worker.terminate(); resolve(event.data); };
        worker.onerror = event => { event.preventDefault(); worker.terminate(); resolve('blocked'); };
        worker.postMessage(41);
    });
}
async function check({ id }) {
    if (id === 'unavailable') {
        await visit({ path: '/outage' + pages[0].path });
        const result = calculate('/outage/assets/calc.js');
        const start = Date.now();
        while (!(await fetch('/waiting/0')).ok) {
            if (Date.now() - start > 8000) throw Error('startup-timeout');
            await new Promise(resolve => setTimeout(resolve, 50));
        }
        if (!(await fetch('/resume/0')).ok || await result !== 'blocked') throw Error('recovery');
    } else if (id === 'retry') {
        if (await calculate('/outage/assets/calc.js') !== 42) throw Error('recovery');
        if (await calculate('/assets/calc.js') !== 'blocked') throw Error('isolation');
    } else if (id === 'normal') {
        await visit(pages[0]);
        if (await calculate('/assets/calc.js') !== 42) throw Error('recovery');
    } else {
        if (id === 'default') await visit(pages[1]);
        const path = id === 'unlisted' ? '/assets/other.js' : '/assets/calc.js';
        if (await calculate(path) !== 'blocked') throw Error('controls');
    }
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
    if (results.length === 1 || results.length % 8 === 0 || results.length === cases.length) {
        await fetch('/progress/' + results.length);
    }
}
await fetch('/done', { method: 'POST', body: JSON.stringify(results) });
