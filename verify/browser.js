import { cases, fields } from './plan.js';

const frame = document.querySelector('iframe');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

async function check(item) {
    frame.width = item.width;
    const loaded = new Promise(resolve => { frame.onload = resolve; });
    frame.src = item.path;
    await loaded;
    const win = frame.contentWindow;
    const doc = win.document;
    if (doc.documentElement.lang.toLowerCase() !== item.lang) return 'language';
    const { input, range, output, sample, reset, inset } = Object.fromEntries(
        Object.entries(fields).map(([key, id]) => [key, doc.getElementById(id)]));
    if (!input || !range || !output || !sample || !reset || !inset) return 'controls';
    for (let i = 0; i < 100 && !output.textContent; i++) await delay(50);
    await doc.fonts.ready;
    const rendered = () => win.getComputedStyle(sample).boxShadow;
    const before = output.textContent;
    if (!before.startsWith('box-shadow:') || input.value !== '0') return 'initial';
    if (win.innerWidth !== item.width || doc.documentElement.scrollWidth > item.width + 1) return 'overflow';
    for (const [control, value] of [[input, '37'], [range, '-19'], [range, '-100'], [input, '100']]) {
        control.value = value;
        for (const type of ['input', 'change']) control.dispatchEvent(new win.Event(type, { bubbles: true }));
        await delay(60);
        if (input.value !== value || range.value !== value) return 'sync';
        if (!output.textContent.startsWith('box-shadow: ' + value + 'px ')) return 'css';
        if (!rendered().split(' ').includes(value + 'px')) return 'preview';
    }
    inset.click();
    await delay(60);
    if (!inset.checked || !output.textContent.includes('inset') || !rendered().includes('inset')) return 'preview';
    reset.click();
    await delay(60);
    if (inset.checked || rendered().includes('inset') || input.value !== '0' || range.value !== '0' || output.textContent !== before) return 'reset';
    return 'pass';
}

const results = [];
for (const item of cases) {
    let status;
    try {
        status = await Promise.race([check(item), delay(20000).then(() => 'timeout')]);
    } catch { status = 'browser'; }
    results.push({ id: item.id, status });
    if (status === 'timeout') break;
}
await fetch('/done', { method: 'POST', body: JSON.stringify(results) });
