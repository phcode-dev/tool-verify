import { equal, expect, openPage, read, reopen, texts, tick, until, visible } from './controls.js';
import { resize } from './locales.js';

const sample = async (ui, pointer = true) => {
    const { doc, get, input, editor } = ui;
    const button = get('example');
    expect(visible(button) && !input.value, 'initial');
    if (pointer) button.dispatchEvent(new ui.win.MouseEvent('click', { detail: 1, bubbles: true }));
    else {
        button.focus();
        button.click();
    }
    await ui.ready();
    expect(button.hidden && doc.activeElement === (pointer ? get('file') : editor()), 'selection');
    expect(visible(doc.querySelector('#html-editor .cm-lineNumbers')) && editor().querySelector('.cm-line span'), 'controls');
    // Read the published example from the input pane and verify its full structure.
    const source = doc.createElement('template');
    source.innerHTML = input.value;
    const title = source.content.querySelector('h1').textContent;
    const name = title.toLowerCase().replaceAll(' ', '-') + '.md';
    const saved = await ui.save(name);
    const rendered = await reopen(ui, saved);
    for (const [selector, count] of [['h1', 1], ['p', 2], ['strong', 1], ['li', 2], ['a', 1]]) {
        const values = texts(source.content, selector);
        expect(values.length === count && values.every(Boolean), 'sample-source');
        equal(texts(rendered, selector), values, 'sample-render');
    }
    expect(rendered.querySelector('a').getAttribute('href') === source.content.querySelector('a').getAttribute('href'), 'sample-render');
    expect(saved.startsWith('# ' + title + '\n') && /^-\s+\S/m.test(saved) && saved.includes('**'), 'sample-syntax');
    equal(texts(ui.result(), '.cm-line'), saved.split('\n'), 'sample-lines');
    return saved;
};

const oversized = () => new Uint8Array(1000001);
const cells = row => [...row.cells].map(cell => cell.textContent.trim());
const grid = table => [...table.rows].map(cells);
const row = (values, tag = 'td') => '<tr>' + values.map(value =>
    '<' + tag + '>' + value + '</' + tag + '>').join('') + '</tr>';
function table(header, rows, caption = '') {
    return '<table>' + (caption ? '<caption>' + caption + '</caption>' : '') +
        (header ? row(header, 'th') : '') + rows.map(values => row(values)).join('') + '</table>';
}
async function exported(ui, html, stem = 'meadow') {
    await ui.file(stem + '.html', html);
    return reopen(ui, await ui.save(stem + '.md'));
}
function target(root, link) {
    const href = link.getAttribute('href');
    expect(href?.startsWith('#') && href.length > 1, 'navigation');
    const matches = root.querySelectorAll('#' + CSS.escape(decodeURIComponent(href.slice(1))));
    expect(matches.length === 1, 'navigation');
    return matches[0];
}
function checkAnchors(root, pairs) {
    const links = [...root.querySelectorAll('p a[href]')];
    equal(links.map(link => [link.textContent, target(root, link).textContent]), pairs, 'navigation');
}

export const journeys = {
    async 'pause-first'(ui) {
        const { get, doc, win, input } = ui;
        const live = get('live-convert');
        expect(live.checked && !input.value, 'initial');
        live.click();
        const menu = [...doc.querySelectorAll('.language-selector-btn')].find(visible);
        menu.click();
        const choice = doc.querySelector('.language-selector.open button[data-lang="fr"]');
        expect(visible(choice), 'language');
        choice.click();
        await until(() => doc.documentElement.lang === 'fr', 'language');
        expect(doc === win.document && !live.checked && !input.value, 'navigation');
        await ui.edit('<h2>Pine ridge</h2>');
        await new Promise(resolve => setTimeout(resolve, 700));
        ui.empty();
        const button = get('convert');
        expect(visible(button) && !button.disabled, 'controls');
        button.click();
        await ui.ready('## Pine ridge');
        await ui.save('document.md', '## Pine ridge');
        expect(!live.checked, 'controls');
    },
    async recipe(ui) {
        const { input, doc, get } = ui;
        ui.empty();
        expect(!input.value && get('live-convert').checked && get('convert').hidden && get('htmd-clear').disabled, 'initial');
        expect(get(ui.editor().getAttribute('aria-labelledby')).textContent.trim() === 'HTML source', 'labels');
        const saved = await sample(ui);
        await ui.copy(saved);
        ui.pane('source');
        get('htmd-clear').click();
        expect(doc.activeElement === ui.editor() && !input.value, 'selection');
        ui.empty();
        expect(await sample(ui, false) === saved);
    },

    async article(ui) {
        const html = '<h1>Planting calendar</h1>\n<p>Sow peas in <strong>April</strong>.</p>';
        const markdown = '# Planting calendar\n\nSow peas in **April**.';
        await ui.edit(html);
        await ui.ready(markdown);
        expect(ui.get('example').hidden, 'controls');
        ui.get('example').click();
        expect(ui.input.value === html);
        await ui.save('document.md', markdown);
        equal(texts(ui.result(), '.cm-line'), markdown.split('\n'));
    },

    async multilingual(ui) {
        const html = '<!doctype html><html><head><title>Archive entry</title></head><body>' +
            '<h2>Fjäll 🌲</h2><ul><li><a href="./trips/å">Åre</a></li></ul>' +
            '<pre><code>print("山")</code></pre></body></html>';
        await ui.file('trek.html', html);
        const saved = await ui.save('trek.md');
        expect(saved.startsWith('## Fjäll 🌲\n') && !saved.includes('Archive entry') &&
            saved.includes('```\nprint("山")\n```'));
        const parsed = await reopen(ui, saved);
        equal(texts(parsed, 'li a'), ['Åre']);
        expect(decodeURI(parsed.querySelector('a').getAttribute('href')) === './trips/å');
        equal(texts(parsed, 'pre code'), ['print("山")']);
    },

    async 'switch-export'(ui) {
        const { win, get, doc } = ui;
        await ui.file('evening.html', '<h2>Orchard</h2>', '## Orchard');
        const button = get('htmd-copy');
        let pending, attempts = 0;
        const writes = [];
        Object.defineProperty(win.navigator, 'clipboard', { configurable: true, value: {
            writeText(value) {
                writes.push(value);
                return new Promise((resolve, reject) => { pending = { resolve, reject }; });
            }
        } });
        const command = doc.execCommand.bind(doc);
        doc.execCommand = (name, ...rest) => {
            if (name !== 'copy') return command(name, ...rest);
            attempts++;
            return false;
        };
        const failed = () => Boolean(doc.querySelector('.tool-error.visible'));
        for (const [action, label] of [['reject', 'Forest'], ['resolve', 'Coast']]) {
            ui.pane('result');
            button.click();
            expect(pending, 'copy');
            ui.pane('source');
            await ui.file(label + '.htm', '<b>' + label + '</b>', '**' + label + '**');
            pending[action]();
            pending = undefined;
            await tick();
            expect(!failed() && attempts === 0 && !button.classList.contains('is-copied'), 'copy');
        }
        equal(writes, ['## Orchard', '**Forest**'], 'copy');
        ui.pane('result');
        const make = win.URL.createObjectURL;
        try {
            win.URL.createObjectURL = () => { throw Error('unavailable'); };
            get('download').click();
        } finally { win.URL.createObjectURL = make; }
        expect(failed(), 'events');
        ui.pane('source');
        await ui.file('trail.final.html', '<p>Path</p>', 'Path');
        expect(!failed(), 'recovery');
        await ui.copy('Path');
        await ui.save('trail.final.md', 'Path');
    },

    async shortcut(ui) {
        await sample(ui);
        ui.get('live-convert').click();
        await ui.edit('<h3>Boardwalk</h3>');
        ui.empty();
        ui.key(ui.editor(), 'Enter', { ctrlKey: true });
        await ui.ready('### Boardwalk');
        expect(visible(ui.result()), 'selection');
        await ui.copy('### Boardwalk');
        ui.pane('source');
        ui.get('htmd-clear').click();
        expect(ui.input.value === '', 'reset');
        ui.empty();
    },

    async 'inert-media'(ui) {
        const { win, doc } = ui;
        const before = new DOMParser().parseFromString(await read(win.location.pathname), 'text/html');
        for (const root of [before, doc]) {
            for (const id of ['file', 'source-filename', 'result-filename', 'conversion-status', 'htmd-preview',
                'html-editor', 'markdown-editor', 'html-source', 'markdown-result']) {
                expect(root.getElementById(id)?.closest('[data-clarity-mask="true"]'), 'controls');
            }
        }
        const resources = () => win.performance.getEntriesByType('resource').map(item => item.name);
        const calibration = win.location.pathname + '?resource-observer';
        await win.fetch(calibration).then(response => response.text());
        await until(() => resources().some(name => name.endsWith(calibration)), 'events');
        const blocked = [];
        doc.addEventListener('securitypolicyviolation', event => blocked.push(event.blockedURI));
        await ui.file('cedar721.html', '<style>body{--cedar721:yes}</style><script>window.trail723=true</script>' +
            '<p>Woodland722</p><img src="/bird724.png" alt="Finch"><iframe src="/hide725"></iframe>',
        'Woodland722\n\n![Finch](/bird724.png)');
        await ui.save('cedar721.md');
        const preview = await ui.preview();
        expect(!preview.querySelector('img,iframe,script,style') && preview.textContent.includes('Finch'), 'preview');
        expect(!win.trail723 && !win.getComputedStyle(doc.body).getPropertyValue('--cedar721'), 'events');
        const events = Array.from(win.dataLayer, args => Array.from(args));
        expect(events.some(([kind, label]) => kind === 'event' && label === 'tool_success'), 'events');
        expect(!/cedar721|Woodland722|trail723|bird724|hide725/.test(JSON.stringify([resources(), blocked, events])), 'events');
    },

    async 'invalid-input'(ui) {
        ui.choose('overflow.htm', oversized());
        await ui.error(/1 MB/);
        ui.empty();
        ui.choose('blank.html', '<style>h1{margin:0}</style>');
        await ui.error(/no convertible content/i);
        expect(ui.get('example').hidden, 'controls');
        ui.empty();
        ui.get('htmd-clear').click();
        await sample(ui);
    },

    async guide(ui) {
        const { doc, get } = ui;
        const section = get('local-html-file'), trigger = section.querySelector('summary');
        trigger.focus({ preventScroll: true });
        expect(doc.activeElement === trigger && !section.open, 'selection');
        trigger.click();
        const answer = section.querySelector('p');
        // A closed details element can still report a rectangle for its content.
        expect(section.open && answer.checkVisibility() && /relative/i.test(section.innerText), 'controls');
        trigger.click();
        expect(!section.open && !answer.checkVisibility() && !/relative/i.test(section.innerText), 'controls');
        const [markup, markdown] = texts(get('conversion-example'), 'pre');
        await ui.edit(markup);
        await ui.ready(markdown);
        await ui.save('document.md', markdown);
        const links = [...doc.querySelectorAll('.related-tools a')];
        for (const path of ['/tools/markdown-viewer.html', '/tools/docx-markdown-converter.html']) {
            expect(links.some(link => visible(link) && link.origin === location.origin && link.pathname === path), 'navigation');
        }
    },

    async tabs(ui) {
        const { doc, get } = ui;
        const source = get('source-tab'), result = get('result-tab');
        for (const width of [1360, 1101, 1100, 1099, 820, 390, 320]) {
            await resize(ui, width);
            // A 1100px iframe can be just over the breakpoint at fractional pixel densities.
            const compact = ui.win.matchMedia('(max-width: 1100px)').matches;
            if (width !== 1100) expect(compact === (width < 1100), 'layout');
            if (!compact) {
                const a = get('html-editor').getBoundingClientRect(), b = get('markdown-editor').getBoundingClientRect();
                expect(a.width && b.width && !visible(source) && Math.abs(a.top - b.top) <= 1 && a.right <= b.left + 1, 'alignment');
            } else {
                expect(visible(source) && visible(result) && visible(ui.editor()) && !visible(ui.result()), 'layout');
                for (const [from, key, to] of [[source, 'ArrowRight', result], [result, 'ArrowLeft', source]]) {
                    ui.key(from, key);
                    expect(doc.activeElement === to && to.getAttribute('aria-selected') === 'true' &&
                        visible(get(to.getAttribute('aria-controls'))) && !visible(get(from.getAttribute('aria-controls'))), 'selection');
                }
            }
            if (width <= 390) {
                const a = get('open').getBoundingClientRect(), b = get('example').getBoundingClientRect();
                expect(Math.abs(a.top - b.top) < 1 && Math.abs(a.height - b.height) < 1 &&
                    a.height >= 44 && b.height >= 44 && a.right < b.left, 'bounds');
            }
        }
    },

    async 'native-fields'() {
        const basic = await openPage(undefined, true);
        basic.input.value = '<h4>Habitat</h4><p>Wetlands</p>';
        basic.input.dispatchEvent(new basic.win.Event('input', { bubbles: true }));
        const expected = '#### Habitat\n\nWetlands';
        await basic.ready(expected);
        basic.pane('result');
        expect(visible(basic.output) && basic.output.readOnly && !basic.result(), 'recovery');
        await basic.save('document.md', expected);
    },

    async captions(ui) {
        const markup = '<table><caption><strong>Signals</strong></caption>' + row(['Rule', 'Light'], 'th') +
            '<tr><td rowspan="2"><code>fog || rain</code></td><td>Red</td></tr>' + row(['Amber']) + '</table>' +
            table(null, [['Shore', 'oak|ash'], ['Ridge', 'pine']]) + '<table><caption>Closing</caption></table><table></table>';
        const saved = await exported(ui, markup);
        const tables = saved.querySelectorAll('table');
        expect(tables.length === 2 && saved.lastElementChild.textContent === 'Closing');
        equal(texts(saved, 'p strong'), ['Signals']);
        equal(grid(tables[0]), [['Rule', 'Light'], ['fog || rain', 'Red'], ['', 'Amber']]);
        equal(texts(tables[0], 'code'), ['fog || rain']);
        equal(grid(tables[1]), [['', ''], ['Shore', 'oak|ash'], ['Ridge', 'pine']]);
    },

    async 'table-size'(ui) {
        await ui.edit(table(null, [['Species' + table(null, [['Elk', 'Bear']], 'Tracks')]]));
        await ui.ready();
        const saved = await reopen(ui, await ui.save('document.md'));
        equal(texts(saved, 'p'), ['Species', 'Tracks']);
        equal(grid(saved.querySelector('table')), [['', ''], ['Elk', 'Bear']]);
        await ui.edit('<table><tr><td colspan="75000">Cloud</td></tr></table>');
        await ui.error(/smaller tables/i);
        ui.empty();
        await ui.edit('<table><tbody></tbody></table>');
        await ui.error(/no convertible content/i);
        ui.empty();
        await ui.edit('<p>Brook</p>');
        await ui.ready('Brook');
    },

    async cancel(ui) {
        const { win, input, status, get } = ui;
        const unit = '<p>Survey <strong>birch</strong> near <a href="route.md">creek</a>.</p>\n';
        const count = Math.floor(999900 / unit.length);
        const markup = unit.repeat(count) + '<p>Fin.</p>';
        const markdown = 'Survey **birch** near [creek](route.md).\n\n'.repeat(count) + 'Fin.';
        const busy = () => /Converting HTML/.test(status.textContent);
        let progress = 0;
        const timer = setInterval(() => { if (busy()) progress++; }, 25);
        try {
            ui.choose('survey.htm', markup);
            await ui.ready(markdown, 60000);
        } finally {
            clearInterval(timer);
        }
        expect(progress > 0, 'events');
        expect(input.value === markup, 'input-text');
        expect(win.getComputedStyle(ui.editor()).whiteSpace === 'pre', 'wrapping');
        await ui.save('survey.md', markdown);
        ui.pane('source');
        const watcher = new MutationObserver(() => {
            if (busy()) {
                watcher.disconnect();
                get('htmd-clear').click();
            }
        });
        watcher.observe(status, { childList: true });
        ui.choose('survey.htm', markup);
        await until(() => /editor cleared/i.test(status.textContent), 'reset');
        expect(!input.value, 'reset');
        ui.empty();
        await sample(ui);
        ui.pane('source');
        expect(['break-spaces', 'pre-wrap'].includes(win.getComputedStyle(ui.editor()).whiteSpace), 'wrapping');
    },

    async 'guide-grid'(ui) {
        const source = ui.get('tables-and-styling').querySelector('pre').textContent.trim();
        const lines = source.split('\n');
        expect(lines.length === 3 && /^\|\s*-+\s*\|\s*-+\s*\|$/.test(lines[1]));
        const expected = [lines[0], lines[2]].map(line => line.split('|').slice(1, -1).map(cell => cell.trim()));
        expect(expected.every(values => values.length === 2 && values.every(Boolean)));
        const saved = await reopen(ui, source);
        equal(grid(saved.querySelector('table')), expected);
    },

    async 'long-page'(ui) {
        const box = () => ui.doc.querySelector('.htmd-input-stage').getBoundingClientRect();
        let previous;
        for (const [w, h] of [[1280, 800], [1920, 1080], [2560, 1440]]) {
            await resize(ui, w, h);
            const r = ui.get('htmd-workbench').getBoundingClientRect();
            expect(r.width > w * 0.93 && r.bottom > h - 40 && r.bottom <= h + 2, 'layout');
            if (previous) expect(box().height - previous.size > 0.8 * (h - previous.height), 'layout');
            previous = { size: box().height, height: h };
        }
        const entries = Array.from({ length: 280 }, (_, i) => 'Cairn ' + i);
        await ui.edit(entries.map(text => '<p>' + text + '</p>').join('\n'));
        await ui.ready(entries.join('\n\n'));
        const scroll = ui.doc.querySelector('#markdown-editor .cm-scroller');
        await until(() => scroll.scrollHeight > scroll.clientHeight, 'overflow');
        expect(Math.abs(previous.size - box().height) < 1, 'layout');
    },

    async compact(ui) {
        const { get, doc } = ui;
        for (const [w, h] of [[1024, 600], [844, 390], [320, 568]]) {
            await resize(ui, w, h);
            for (const control of [get('example'), get('open'), ui.editor().querySelector('.cm-line')]) {
                const rect = control.getBoundingClientRect();
                expect(rect.height && rect.top >= 0 && rect.bottom <= h, 'bounds');
            }
        }
        ui.editor().focus({ preventScroll: true });
        expect(doc.activeElement === ui.editor(), 'selection');
        ui.choose('long.html', oversized());
        await ui.error(/1 MB/);
        expect(ui.status.getBoundingClientRect().top < ui.editor().getBoundingClientRect().top, 'layout');
    },

    async preview(ui) {
        const sampleText = await sample(ui);
        const first = await ui.preview();
        expect(first.querySelector('h1') && first.querySelector('strong') && first.querySelectorAll('li').length === 2, 'preview');
        ui.get('htmd-preview-toggle').click();
        expect(visible(ui.result()) && ui.output.value === sampleText && !visible(first), 'preview');

        const markup = table(['Track'], [['Dunes']]) +
            '<p><a href="/trail-278">Open</a> <img src="/coast-279.png" alt="Seaside"></p>';
        await ui.edit(markup);
        const md = await ui.ready();
        const preview = await ui.preview();
        equal(grid(preview.querySelector('table')), [['Track'], ['Dunes']]);
        expect(!preview.querySelector('[href], [src]') && preview.textContent.includes('Seaside'), 'preview');
        expect(md.includes('[Open](/trail-278)') && md.includes('![Seaside](/coast-279.png)'));
        await ui.copy(md);
        await ui.save('document.md', md);
        expect(!ui.win.performance.getEntriesByType('resource').some(event => /trail-278|coast-279/.test(event.name)), 'events');
        await ui.edit('<h3>Cliffs</h3>');
        await ui.ready('### Cliffs');
        ui.pane('result');
        await until(() => visible(preview) && preview.querySelector('h3')?.textContent === 'Cliffs', 'preview');
        expect(!preview.querySelector('table') && ui.get('htmd-preview-toggle').getAttribute('aria-pressed') === 'true', 'preview');
    },

    async spacers(ui) {
        const header = ['Week', 'Project', 'Hours'];
        const rows = [['W1', 'Paths', '15'], ['W2', 'Lakes', '12']];
        const total = table(null, [['Combined', '27']]);
        const report = table(null, [['<strong>Volunteers</strong>'],
            ['<p>Summer</p>' + table(header, rows, 'Schedule')], [total], ['Filed']]);
        const saved = await exported(ui, table(null, [['&nbsp;', '<section>' + report + '</section>']]));
        for (const root of [saved, await ui.preview()]) {
            const pair = root.querySelectorAll('table');
            expect(pair.length === 2 && !root.querySelector('table table'));
            equal(grid(pair[0]), [header, ...rows]);
            equal(grid(pair[1]), [['', ''], ['Combined', '27']]);
            expect(/Volunteers.*Summer.*Schedule.*Paths.*Lakes.*Combined.*Filed/s.test(root.textContent));
        }

        ui.get('htmd-preview-toggle').click();
        const bulletin = '<table role="presentation"><tr><td><h2>Work day</h2>' +
            '<p>Meet at <strong>noon</strong> by the <a href="gate.md">gate</a>.</p></td></tr></table>' +
            '<table role="none"><tr><td><p>Bring <em>both</em> items.</p>' +
            '<ul><li>Gloves</li><li>Rake</li></ul></td></tr></table>' +
            table(['Team', 'Hours'], [['East', '8'], ['West', '6']]);
        await ui.edit(bulletin);
        await ui.ready();
        const notice = await reopen(ui, await ui.save('meadow.md'));
        for (const root of [notice, await ui.preview()]) {
            const tables = root.querySelectorAll('table');
            expect(tables.length === 1, 'result-text');
            equal(grid(tables[0]), [['Team', 'Hours'], ['East', '8'], ['West', '6']]);
            equal(texts(root, 'h2'), ['Work day']);
            equal(texts(root, 'p'), ['Meet at noon by the gate.', 'Bring both items.']);
            equal(texts(root, 'p strong'), ['noon']);
            equal(texts(root, 'p em'), ['both']);
            equal(texts(root, 'ul > li'), ['Gloves', 'Rake']);
        }
        equal(texts(notice, 'p a'), ['gate']);
        expect(notice.querySelector('p a').getAttribute('href') === 'gate.md', 'navigation');
    },

    async badge(ui) {
        const rows = [['Dawn', 'Cormorants', '6'], ['Noon', 'Egrets', '14']];
        const birds = table(null, rows, 'Sightings');
        const html = '<table><tr><th colspan="2">Watch log</th></tr>' +
            row(['<img src="egret.svg" alt="Reeds">Wetland', birds]) + '</table>';
        await ui.edit(html);
        await ui.ready();
        expect((await ui.save('document.md')).includes('![Reeds](egret.svg)'));
        const root = await ui.preview();
        expect(/Watch log.*Reeds.*Wetland.*Sightings.*Dawn.*Noon/s.test(root.textContent), 'preview');
        const inner = [...root.querySelectorAll('table')].find(node => node.textContent.includes('Cormorants'));
        equal(grid(inner).slice(1), rows);
    },

    async catalog(ui) {
        const head = ['Bed', 'Plants', 'Sunlight'];
        const plants = ['Name', 'Count'];
        const pots = table(['Pot', 'Plants'], [['Clay', '11'], ['Stone', '13']], 'Containers');
        const north = table(plants, [['Iris', '9'], ['Daisy', '10']], 'Bulbs');
        const south = table(plants, [['Thyme', '4'], ['Sage', pots]], 'Herbs');
        const html = table(head, [['Hill', north, 'High'], ['Pond', south, 'Low']]);
        const saved = await exported(ui, html);
        const preview = await ui.preview();
        for (const root of [preview, saved]) {
            const main = root.querySelector('table');
            equal(cells(main.rows[0]), head);
            equal([...main.rows].slice(1).map(r => [cells(r)[0], cells(r)[2]]), [['Hill', 'High'], ['Pond', 'Low']]);
            const details = cell => target(root, cell.querySelector('a[data-footnote-ref]')).querySelector('table');
            const first = details(main.rows[1].cells[1]), second = details(main.rows[2].cells[1]);
            equal(grid(first), [plants, ['Iris', '9'], ['Daisy', '10']]);
            equal(grid(second).slice(0, 2), [plants, ['Thyme', '4']]);
            expect(cells(second.rows[2])[0] === 'Sage');
            equal(grid(details(second.rows[2].cells[1])), [['Pot', 'Plants'], ['Clay', '11'], ['Stone', '13']]);
        }
        const first = preview.querySelector('a[data-footnote-ref]'), note = target(preview, first);
        const url = ui.win.location.href;
        first.focus();
        first.click();
        expect(ui.doc.activeElement === note, 'selection');
        note.querySelector('a[data-footnote-backref]').click();
        expect(ui.doc.activeElement === first && ui.win.location.href === url, 'navigation');
    },

    async spans(ui) {
        const markup = '<table><thead>' + row(['Route', 'Team', 'Place'], 'th') + '</thead>' +
            '<tfoot>' + row(['Closed', 'All', 'Gate']) + '</tfoot>' +
            '<tbody><tr><td>1</td><td rowspan="3">West</td><td>Ridge</td></tr>' +
            '<tr><td rowspan="2">2</td><td>Hill</td></tr>' + row(['Lake']) + '</tbody>' +
            '<tbody><tr><td rowspan="0">3</td><td>East</td><td>Dune</td></tr>' +
            row(['Coast', 'Pier']) + '</tbody><tbody>' +
            row(['4', 'North', '<p>Kit</p><ul><li>Rope</li><li>Torch</li></ul><p>Check weather</p>']) + '</tbody></table>';
        const saved = await exported(ui, markup);
        for (const root of [saved, await ui.preview()]) {
            const all = root.querySelector('table');
            expect(all.rows.length === 8);
            equal(grid(all).slice(1, 6), [
                ['1', 'West', 'Ridge'], ['2', '', 'Hill'], ['', '', 'Lake'], ['3', 'East', 'Dune'], ['', 'Coast', 'Pier']
            ]);
            equal(cells(all.rows[7]), ['Closed', 'All', 'Gate']);
            equal(cells(all.rows[6]).slice(0, 2), ['4', 'North']);
            const list = target(root, all.rows[6].cells[2].querySelector('a[data-footnote-ref]'));
            equal(texts(list, 'ul li'), ['Rope', 'Torch']);
            const paragraphs = texts(list, 'p');
            expect(paragraphs[0] === 'Kit' && paragraphs.at(-1).startsWith('Check weather'));
        }
    },

    async candidate(ui) {
        const saved = await exported(ui, '<p><img src="./leaf.png" alt="Oak">' +
            '<img alt="Fir" srcset="../tree.png 2x"></p>');
        equal([...saved.querySelectorAll('img')].map(img => [img.alt, img.getAttribute('src')]),
            [['Oak', './leaf.png'], ['Fir', '../tree.png']]);

        const photos = await exported(ui, '<base href="https://woods.invalid/maps/"><p>' +
            '<img alt="Pine" srcset="wide.png 2x, pine,west.png 1x, huge.png 3x">' +
            '<img alt="Elm" srcset="large.png 2x, elm.png">' +
            '<img alt="Ash" srcset="../ash.png 3x, small.png 2x">' +
            '<img alt="Birch" srcset="narrow.png 480w, broad.png 960w">' +
            '<img alt="Yew" src="yew.png" srcset="other.png 1x, tall.png 2x"></p>', 'grove');
        equal([...photos.querySelectorAll('img')].map(img => [img.alt, img.getAttribute('src')]), [
            ['Pine', 'https://woods.invalid/maps/pine,west.png'],
            ['Elm', 'https://woods.invalid/maps/elm.png'],
            ['Ash', 'https://woods.invalid/ash.png'],
            ['Birch', 'https://woods.invalid/maps/narrow.png'],
            ['Yew', 'https://woods.invalid/maps/yew.png']
        ], 'result-text');
    },

    async jump(ui) {
        const saved = await exported(ui, '<p><a href="#where">Find it</a></p><h2 id="where">Alpine shelter</h2>');
        checkAnchors(saved, [['Find it', 'Alpine shelter']]);
    },

    async fence(ui) {
        const body = 'walk()\n\nstop()\n\n\n';
        const saved = await exported(ui, '<pre><code>' + body + '</code></pre>');
        expect(saved.querySelector('pre > code').textContent === body);
        expect(ui.output.value.split('\n').slice(1, -1).join('\n') === body.slice(0, -1));
    },

    async numbering(ui) {
        const saved = await exported(ui, '<ol><li value="23">Beach</li><li>Wood</li></ol>');
        expect(saved.querySelector('ol')?.start === 23);
        equal(texts(saved, 'ol > li'), ['Beach', 'Wood']);
    },

    async 'nine-digits'(ui) {
        const saved = await exported(ui, '<ol start="999999999"><li>Trail</li><li>Steps</li><li>Bridge</li></ol>');
        expect(saved.querySelector('ol')?.start === 999999999);
        equal(texts(saved, 'ol > li'), ['Trail', 'Steps', 'Bridge']);
    },

    async literals(ui) {
        const values = ['m || n', '\\|', 'edge\\|case'];
        const html = table(['Token', 'Key'], values.map((value, i) => ['<code>' + value + '</code>', 'K' + i]));
        const saved = await exported(ui, html);
        for (const root of [saved, await ui.preview()]) {
            equal(texts(root, 'td code'), values);
            equal(texts(root, 'td:nth-child(2)'), ['K0', 'K1', 'K2']);
        }
    },

    async checklist(ui) {
        const markup = '<ul><li><input type="checkbox" checked> Plan</li>' +
            '<li><label><input type="checkbox" disabled> Walk</label></li>' +
            '<li><span><input type="checkbox" disabled checked> Log</span></li></ul>';
        const saved = await exported(ui, markup);
        equal([...saved.querySelectorAll('li')].map(item => [
            item.querySelector('input[type=checkbox]').checked, item.textContent.trim()
        ]), [[true, 'Plan'], [false, 'Walk'], [true, 'Log']]);
    },

    async 'line-break'(ui) {
        const saved = await exported(ui, '<p>Run<code>left<br>right</code>Now</p>');
        const p = saved.querySelector('p');
        equal(texts(p, 'code'), ['left', 'right']);
        expect(p.querySelector('code + br + code') && p.textContent.replaceAll('\n', '') === 'RunleftrightNow');
    },

    async tooltips(ui) {
        const saved = await exported(ui, '<p><a href="trails.htm" title="Short\nLong">Routes</a>' +
            ' <img src="./river.png" alt="Creek" title="Deep\nShallow"></p>');
        const link = saved.querySelector('a'), img = saved.querySelector('img');
        equal([link.getAttribute('href'), link.title, img.getAttribute('src'), img.title],
            ['trails.htm', 'Short\nLong', './river.png', 'Deep\nShallow']);
    },

    async 'keep-edits'(ui) {
        await ui.file('day.journal.htm', '<h3>Shelter</h3>', '### Shelter');
        const html = '<h3>Cabin</h3>';
        await ui.edit(html);
        await ui.ready('### Cabin');
        let refused = false;
        const unreadable = file => {
            file.arrayBuffer = async () => {
                refused = true;
                throw new DOMException('Offline', 'NotReadableError');
            };
        };
        for (const [data, reason, inject] of [
            [oversized(), /1 MB/], ['<p>Hut</p>', /read/i, unreadable], [Uint8Array.of(255, 240, 31), /UTF-8/]
        ]) {
            ui.choose('other.html', data, inject);
            await ui.error(reason);
            expect(ui.input.value === html && ui.get('source-filename').textContent === 'day.journal.htm', 'recovery');
            await ui.save('day.journal.md', '### Cabin');
        }
        expect(refused, 'events');
        await ui.file('coast.html', '<p>Île 🐟 �</p>', 'Île 🐟 �');
        await ui.save('coast.md', 'Île 🐟 �');
    },

    async 'deferred-file'(ui) {
        let release;
        ui.choose('late.htm', '<h1>Autumn</h1>', file => {
            const read = file.arrayBuffer.bind(file);
            file.arrayBuffer = async () => {
                const bytes = await read();
                await new Promise(resolve => { release = resolve; });
                return bytes;
            };
        });
        await until(() => release && /Opening HTML/.test(ui.status.textContent), 'events');
        await ui.edit('<h1>Winter</h1>');
        await ui.ready('# Winter');
        release();
        await tick();
        expect(ui.input.value === '<h1>Winter</h1>', 'recovery');
        await ui.save('document.md', '# Winter');
    },

    async 'image-addresses'(ui) {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 2;
        const addresses = ['bay.jpg', 'bay,west.jpg', 'bay.jpg?size=80,70', canvas.toDataURL()];
        const images = addresses.flatMap(src => ['', ' 1x', ' 2x'].map(scale => ({ src, scale })));
        const saved = await exported(ui, images.map(({ src, scale }, i) =>
            '<p><img alt="Bay ' + i + '" srcset="' + src + scale + '"></p>').join('\n'));
        equal([...saved.querySelectorAll('img')].map(image => [image.alt, image.getAttribute('src')]),
            images.map(({ src }, i) => ['Bay ' + i, src]));
    },

    async resolve(ui) {
        for (const [base, link, image] of [
            ['https://woods.invalid/hike/', 'https://woods.invalid/start', 'https://woods.invalid/hike/icon.png'],
            ['../hike/', '../start', '../hike/icon.png']
        ]) {
            const html = '<p><a href="../start">Index</a></p><base href="' + base + '">' +
                '<base href="https://other.invalid/"><p><img src="icon.png" alt="Tree"></p>';
            const saved = await exported(ui, html);
            equal([saved.querySelector('a').getAttribute('href'), saved.querySelector('img').getAttribute('src')], [link, image]);
        }
    },

    async symbols(ui) {
        const saved = await exported(ui, '<p><a href="#moon">Night</a> <a href="#sun">Morning</a></p>' +
            '<h2 id="sun">!!!</h2><h2 id="moon">...</h2>');
        checkAnchors(saved, [['Night', '...'], ['Morning', '!!!']]);
    },

    async 'live-switch'(ui) {
        const { get } = ui;
        const manual = get('convert');
        expect(get('live-convert').checked && manual.hidden, 'initial');
        await ui.edit('<p>Monday</p>');
        await ui.ready('Monday');
        expect(visible(ui.editor()) && !visible(ui.result()) && !visible(get('example')), 'selection');
        get('live-convert').click();
        expect(visible(manual) && manual.disabled, 'controls');
        await ui.edit('<p>Tuesday</p>');
        ui.empty();
        expect(!manual.disabled, 'controls');
        manual.click();
        await ui.ready('Tuesday');
        expect(visible(ui.result()) && !visible(ui.editor()), 'selection');
        await ui.file('days.htm', '<p>Wednesday</p>', 'Wednesday');
        expect(visible(ui.result()) && !get('live-convert').checked, 'selection');
        await ui.save('days.md', 'Wednesday');
        ui.pane('source');
        get('htmd-clear').click();
        expect(visible(get('example')) && manual.disabled, 'reset');
        ui.empty();
    },

    async retry(ui) {
        const { win, get } = ui;
        const start = win.Worker;
        let denied = false;
        // Refuse a single worker launch, then use the real worker on retry.
        win.Worker = new Proxy(start, {
            construct(Type, args) {
                if (!String(args[0]).includes('html-to-markdown-worker')) return new Type(...args);
                denied = true;
                win.Worker = start;
                throw new DOMException('Unavailable', 'NetworkError');
            }
        });
        await ui.edit('<h2>Badger</h2>');
        await ui.error(/conversion failed/i);
        ui.empty();
        const retry = get('convert');
        expect(denied && get('live-convert').checked && visible(retry) && !retry.disabled, 'recovery');
        retry.click();
        await ui.ready('## Badger');
        expect(retry.hidden, 'recovery');
        await ui.save('document.md', '## Badger');
    },

    async 'newer-file'(ui) {
        const { win } = ui;
        const start = win.Worker;
        let deliver;
        // Hold a real completed conversion until a second file is ready.
        win.Worker = new Proxy(start, {
            construct(Type, args) {
                const worker = new Type(...args);
                if (String(args[0]).includes('html-to-markdown-worker')) {
                    win.Worker = start;
                    worker.addEventListener('message', event => {
                        event.stopImmediatePropagation();
                        const handler = worker.onmessage;
                        deliver = () => {
                            expect(event.data.markdown === 'Summit', 'events');
                            handler.call(worker, event);
                        };
                    }, { once: true });
                }
                return worker;
            }
        });
        await ui.edit('<p>Summit</p>');
        await until(() => deliver, 'events');
        ui.empty();
        // A finger placed on the result tab must still hit it when processing ends.
        await ui.doc.fonts.ready;
        const tab = ui.get('result-tab');
        const position = tab.getBoundingClientRect();
        const hitsTab = () => tab.contains(ui.doc.elementFromPoint(position.left + position.width / 2,
            position.top + position.height / 2));
        const indicator = ui.doc.querySelector('#source-panel .htmd-progress');
        expect(hitsTab() && visible(indicator) && indicator.textContent === ui.status.textContent, 'controls');
        await ui.file('next.stop.html', '<p>Valley</p>', 'Valley');
        expect(hitsTab() && !visible(indicator) && Math.abs(tab.getBoundingClientRect().top - position.top) <= 1, 'layout');
        deliver();
        await tick();
        expect(ui.input.value === '<p>Valley</p>', 'recovery');
        await ui.save('next.stop.md', 'Valley');
    },

    async restore(ui) {
        const { get, input } = ui;
        const html = '<h1>Night walk</h1><p>Look up.</p>';
        const markdown = '# Night walk\n\nLook up.';
        await ui.file('night.walk.htm', html, markdown);
        get('htmd-clear').click();
        ui.empty();
        expect(!input.value && visible(get('undo-clear')) && get('result-filename').textContent === 'document.md', 'reset');
        get('undo-clear').click();
        await ui.ready(markdown);
        expect(input.value === html && get('source-filename').textContent === 'night.walk.htm', 'recovery');
        await ui.save('night.walk.md', markdown);
    }
};
