import { ensure, waitFor } from './controls.js';
import { pages } from './plan.js';

const basket = { bins: [{ item:'apple' }, { item:'apple' }], total:2 };
const source = JSON.stringify(basket);
const printed = pad => JSON.stringify(basket, null, pad);
const frameTick = w => new Promise(done => w.requestAnimationFrame(() => w.requestAnimationFrame(done)));
async function populated(ui) {
    ui.choose(source);
    await ui.done(printed(2));
    ui.hit('jsonTreeTab');
    await ui.search('apple', '/bins/0/item');
    ui.hit('jsonSearchNext');
    intact(ui);
}
function intact(ui) {
    ensure(ui.value('jsonInput') === source && ui.value('jsonSearch') === 'apple', 'selection');
    ensure(ui.value('jsonPointer') === '/bins/1/item' && !ui.get('jsonCopyPath').disabled, 'selection');
}
async function resize(ui, width) {
    ui.frame.width = width;
    ui.frame.height = width > 700 ? 450 : 850;
    await waitFor(() => Math.abs(ui.w.innerWidth - width) < 2, 'layout');
    await frameTick(ui.w);
    ensure(ui.d.documentElement.scrollWidth <= ui.d.documentElement.clientWidth + 1, 'overflow');
}
async function rejected(ui) {
    await waitFor(() => ui.get('errorDisplay').getClientRects().length && ui.get('errorDisplay').textContent.trim(), 'recovery');
}
function clipboard(ui) {
    const observed = [];
    Object.defineProperty(ui.w.navigator, 'clipboard', { configurable:true, value:{
        async writeText(value) { observed.push(value); }
    } });
    return observed;
}
function readLater(ui) {
    let resume;
    const proto = ui.w.File.prototype, read = proto.arrayBuffer;
    proto.arrayBuffer = function () {
        proto.arrayBuffer = read;
        const body = read.call(this);
        return new Promise(resolve => { resume = () => resolve(body); });
    };
    ui.choose(source);
    ensure(typeof resume === 'function' && ui.get('jsonWorkbench').getAttribute('aria-busy') === 'true', 'initial');
    return resume;
}

export const journeys = {
    async 'view-boundary'(ui) {
        await populated(ui);
        await ui.d.fonts.ready;
        for (const width of [320, 390, 901]) {
            await resize(ui, width);
            const menu = ui.get('jsonIndent');
            menu.scrollIntoView({ block:'center' });
            await frameTick(ui.w);
            const area = menu.getBoundingClientRect();
            ensure(Math.min(area.width, area.height) >= 44, 'bounds');
            ensure(menu.contains(ui.d.elementFromPoint(area.left + area.width / 2, Math.floor(area.top + 43))), 'bounds');
            for (const key of ['Code','Tree']) {
                const tab = ui.get('json' + key + 'Tab');
                tab.scrollIntoView({ block:'center' });
                await frameTick(ui.w);
                const box = tab.getBoundingClientRect();
                ensure(box.width >= 44 && box.height >= 44, 'bounds');
                const target = ui.d.elementFromPoint(box.left + box.width / 2, Math.floor(box.top + 43));
                ensure(tab.contains(target), 'bounds');
                target.click();
                ensure(tab.getAttribute('aria-selected') === 'true' && !ui.get(tab.getAttribute('aria-controls')).hidden, 'controls');
                intact(ui);
                await ui.done(printed(2));
            }
        }
    },
    async 'keep-selection'(ui) {
        await populated(ui);
        for (const indent of ['tab','3','2']) {
            ui.set('jsonIndent', indent);
            await ui.done(printed(indent === 'tab' ? '\t' : +indent));
            ensure(!ui.get('jsonTreePanel').hidden, 'selection');
            intact(ui);
        }
        const writes = clipboard(ui);
        ui.hit('jsonCopyPath');
        await waitFor(() => writes[0] === '/bins/1/item', 'copy');
    },
    async 'translate-open'(ui) {
        await populated(ui);
        ui.set('jsonIndent','4');
        await ui.done(printed(4));
        for (const code of ['es','ar','en']) {
            await ui.language(code);
            ensure(ui.w.location.pathname === pages[0].path && !ui.get('jsonTreePanel').hidden, 'navigation');
            ensure(ui.value('jsonIndent') === '4', 'active-language');
            intact(ui);
            await ui.done(printed(4));
        }
        ui.hit('jsonSearchPrev');
        ensure(ui.value('jsonPointer') === '/bins/0/item', 'selection');
    },
    async swivel(ui) {
        const doc = { notes:'fruit'.repeat(550) };
        ui.choose(JSON.stringify(doc));
        await ui.done(JSON.stringify(doc, null, 2));
        await ui.language('ar');
        for (const width of [960, 320, 1024, 375]) {
            await resize(ui, width);
            for (const pane of ui.d.querySelectorAll('.json-cm .cm-scroller')) pane.scrollLeft = 80;
            ui.hit('jsonTreeTab');
            ensure(!ui.get('jsonTree').hidden && ui.value('jsonInput') === JSON.stringify(doc), 'layout');
            ui.hit('jsonCodeTab');
        }
    },
    async 'bad-import'(ui) {
        await populated(ui);
        ui.choose(null);
        intact(ui);
        ui.choose(new ui.w.Uint8Array([0xc3, 0x28]));
        await rejected(ui);
        ensure(ui.value('jsonOutput') === printed(2), 'recovery');
        intact(ui);
        ui.choose('true');
        await ui.done('true');
        ensure(ui.value('jsonPointer') === '', 'selection');
    },
    async 'read-settings'(ui) {
        ui.choose('42');
        await ui.done('42');
        const finish = readLater(ui);
        ui.set('jsonIndent','4');
        finish();
        await ui.done(printed(4));
    },
    async superseded(ui) {
        const finish = readLater(ui);
        ui.set('jsonIndent','3');
        await ui.paste('[9]');
        finish();
        ui.hit('validateBtn');
        await ui.done('[\n   9\n]');
        ensure(ui.value('jsonInput') === '[9]');
    },
    async 'clear-start-over'(ui) {
        await populated(ui);
        let answers = 0;
        ui.w.confirm = () => ++answers === 2;
        ui.hit('jsonExampleBtn');
        intact(ui);
        ui.hit('jsonExampleBtn');
        await waitFor(() => ui.value('jsonOutput').includes('9007199254740993'));
        ensure(answers === 2, 'events');
        ui.hit('clearBtn');
        for (const id of ['jsonInput','jsonOutput','jsonPointer','jsonSearch']) ensure(!ui.value(id), 'reset');
        ensure(ui.get('copyOutputBtn').disabled && ui.get('jsonDownloadBtn').disabled, 'reset');
    },
    async 'path-ambiguity'(ui) {
        ui.choose('{"~/":8,"~/":9}');
        await ui.done('{\n  "~/": 8,\n  "~/": 9\n}');
        ui.hit('jsonTreeTab');
        ui.d.querySelector('#jsonTree [role=treeitem]:last-child').click();
        ensure(ui.get('jsonCopyPath').disabled && !ui.get('jsonDuplicate').hidden &&
            ui.value('jsonPointer') === '/~0~1', 'selection');
        const writes = clipboard(ui);
        ui.hit('jsonCopyValue');
        await waitFor(() => writes[0] === '9', 'copy');
    },
    async 'save-exact'(ui) {
        const literal = '{"n":9007199254740997,"n":-0,"v":3.500e+3}';
        await ui.paste(' ' + literal + ' ');
        ui.hit('minifyBtn');
        await ui.done(literal);
        let bytes, filename;
        const create = ui.w.URL.createObjectURL.bind(ui.w.URL);
        ui.w.URL.createObjectURL = blob => { bytes = blob; return create(blob); };
        ui.w.HTMLAnchorElement.prototype.click = function () { filename = this.download; };
        ui.hit('jsonDownloadBtn');
        ensure(filename === 'formatted.json' && await bytes.text() === literal, 'events');
        const writes = clipboard(ui);
        ui.hit('copyOutputBtn');
        await waitFor(() => writes[0] === literal, 'copy');
    },
    async 'repair-typo'(ui) {
        ui.choose('0');
        await ui.done('0');
        ui.choose('[1,]');
        await rejected(ui);
        ensure(/line 1, column [0-9]+/.test(ui.get('errorDisplay').textContent) && !ui.get('jsonStale').hidden, 'recovery');
        ensure(ui.value('jsonOutput') === '0' && ui.get('jsonDownloadBtn').disabled && ui.get('copyOutputBtn').disabled);
        ui.choose('[1]');
        await ui.done('[\n  1\n]');
        ensure(ui.get('jsonStale').hidden, 'recovery');
    },
    async 'outside-window'(ui) {
        const doc = ['seed', ...Array(503).fill(false), 'seed'];
        ui.choose(JSON.stringify(doc));
        await ui.done(JSON.stringify(doc, null, 2));
        ui.hit('jsonTreeTab');
        await ui.search('seed', '/0');
        ui.hit('jsonSearchNext');
        ensure(ui.value('jsonPointer') === '/504' && !ui.get('jsonTreePrev').disabled, 'selection');
        ui.hit('jsonSearchNext');
        ensure(ui.value('jsonPointer') === '/0', 'selection');
        await ui.language('ml');
        for (const width of [768,320]) {
            ui.frame.width = width;
            await ui.d.fonts.ready;
            const pager = ui.get('jsonTreePagination');
            ensure(pager.clientWidth > 0 && pager.scrollWidth <= pager.clientWidth + 1, 'pager');
            const panel = ui.get('jsonTreePanel').getBoundingClientRect();
            ensure(ui.get('jsonPointerHint').getBoundingClientRect().bottom <= panel.bottom + 1, 'tree-size');
            ui.hit('jsonTreeNext');
            ensure(!ui.get('jsonTreePrev').disabled, 'next-page');
            ui.hit('jsonTreePrev');
            ensure(!ui.get('jsonTreeNext').disabled, 'previous-page');
        }
    },
    async 'depth-limit'(ui) {
        ui.choose(new ui.w.Uint8Array(2097153));
        await rejected(ui);
        ensure(ui.get('errorDisplay').textContent.includes('2 MiB'), 'recovery');
        const wrap = count => '['.repeat(count) + '0' + ']'.repeat(count);
        ui.choose(wrap(129));
        await rejected(ui);
        ensure(ui.get('errorDisplay').textContent.includes('128'), 'recovery');
        ui.choose(wrap(128));
        await ui.done(JSON.stringify(JSON.parse(wrap(128)), null, 2));
    },
    async 'worker-unavailable'(ui) {
        let attempts = 0;
        ui.w.Worker = class { constructor() { attempts++; throw Error(); } };
        ui.choose(source);
        await ui.done(printed(2));
        ensure(attempts === 1, 'events');
    },
    async 'load-denied'(ui) {
        let blocked = false;
        ui.d.addEventListener('securitypolicyviolation', event => {
            if (event.effectiveDirective === 'worker-src') blocked = true;
        });
        ui.choose(source);
        await ui.done(printed(2));
        await waitFor(() => blocked, 'events');
        ui.choose('[false,]');
        await rejected(ui);
        ensure(ui.get('errorDisplay').textContent.includes('line 1') && ui.get('jsonDownloadBtn').disabled, 'recovery');
    },
    async 'copy-declined'(ui) {
        ui.choose(source);
        await ui.done(printed(2));
        let denied = false, manual = false;
        Object.defineProperty(ui.w.navigator,'clipboard',{value:{ async writeText() { denied = true; throw Error(); } }});
        ui.d.execCommand = action => { manual = action === 'copy'; return false; };
        ui.hit('copyOutputBtn');
        await rejected(ui);
        ensure(denied && manual && ui.get('errorDisplay').textContent.includes('manually'), 'copy');
        ensure(!ui.get('jsonDownloadBtn').disabled && ui.value('jsonOutput') === printed(2), 'recovery');
    },
    async 'key-navigation'(ui) {
        ui.choose(source);
        await ui.done(printed(2));
        for (const [key,from,to] of [['End','Code','Tree'],['Home','Tree','Code'],['ArrowRight','Code','Tree']]) {
            const tab = name => ui.get('json' + name + 'Tab');
            tab(from).focus();
            tab(from).dispatchEvent(new ui.w.KeyboardEvent('keydown',{ key, bubbles:true, cancelable:true }));
            ensure(tab(to) === ui.d.activeElement && tab(to).getAttribute('aria-selected') === 'true', 'navigation');
            await ui.done(printed(2));
        }
    },
    async 'data-boundary'(ui) {
        ui.choose('{"fruit":"citrus-9601"}');
        await ui.done('{\n  "fruit": "citrus-9601"\n}');
        const events = [...ui.w.dataLayer].map(item => Array.from(item));
        const urls = ui.w.performance.getEntriesByType('resource').map(entry => entry.name);
        ensure(events.filter(x => x[1] === 'tool_success').length === 1, 'events');
        ensure(!/orchard-731|citrus-9601/.test(JSON.stringify([events,urls,ui.w.location.href])), 'events');
        for (const id of ['jsonInputCode','jsonOutputCode','jsonTree','jsonSearch','jsonFile','jsonPointer']) {
            ensure(ui.get(id).closest('[data-clarity-mask=true]'), 'labels');
        }
    },
    async 'clean-navigation'(ui) {
        const loaded = new Promise(done => ui.frame.addEventListener('load', done, { once:true }));
        ui.d.querySelector('button.language-option[data-lang=es]').click();
        await loaded;
        await waitFor(() => ui.frame.contentDocument.documentElement.lang === 'es', 'language');
        ensure(ui.frame.contentWindow.location.pathname === '/tools/es/json-formatter.html','navigation');
    }
};
