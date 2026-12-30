import { pages, cases } from './plan.js';

const range = document.querySelector('meta[name="range"]');
const [begin, end] = range ? range.content.split(',').map(Number) : [0, cases.length];
const rows = [];
const key = 'visit';
for (let i = begin; i < end; i++) {
    const { id, lang, symbol, text } = cases[i];
    let status = 'pass';
    try {
        // A later visit must have a new origin with no prior visit's state.
        const previous = i === begin ? null : cases[i - 1].id;
        if (sessionStorage.getItem(key) !== previous) throw Error();
        const response = await fetch(pages[0].path);
        if (!response.ok) throw Error();
        const page = new DOMParser().parseFromString(await response.text(), 'text/html');
        if (page.documentElement.lang !== lang || !page.querySelector('h1')) throw Error();
        const example = document.createElement('textarea');
        example.innerHTML = symbol;
        if (example.value !== text) throw Error();
        sessionStorage.setItem(key, id);
    } catch {
        status = 'navigation';
    }
    rows.push({ id, status });
    if (status !== 'pass') break;
    await fetch('/progress/' + (i + 1));
}
await fetch('/done', { method: 'POST', body: JSON.stringify(rows) });
