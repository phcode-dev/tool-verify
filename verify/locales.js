import { ensure, waitFor, view, sample } from './controls.js';
import { pages, toJson, slug } from './plan.js';

export async function openPage(frame, page = pages[0]) {
    localStorage.removeItem('phcode-language');
    frame.width = 390;
    frame.height = 850;
    // The previous navigation can finish after we request the next page.
    // Bind controls only to the new document at the requested path.
    const previous = frame.contentDocument;
    frame.src = page.path;
    await waitFor(() => {
        const current = frame.contentDocument;
        return current && current !== previous && current.location.pathname === page.path &&
            current.readyState === 'complete';
    }, 'load-timeout');
    const ui = view(frame);
    await waitFor(ui.loaded, 'load-timeout');
    ensure(ui.w.location.pathname === page.path && ui.d.documentElement.lang === page.lang, 'page-language');
    ensure(ui.d.querySelector('link[rel=canonical]').href === 'https://phcode.dev' + page.path, 'labels');
    return ui;
}

export async function locale(ui, code) {
    const { d, get, val } = ui;
    ui.frame.width = 320;
    const response = await fetch('/strings/translated/pages/tools/' + slug + '/' + code + '.json');
    ensure(response.ok, 'translation');
    const { dir, strings } = await response.json();
    ui.choose(sample);
    await ui.done();
    const status = strings.TOOL_CJ_STATUS.replace('{0}', toJson ? 1 : 2).replace('{1}', toJson ? 3 : 2);
    await ui.language(code);
    await waitFor(() => get('Status').textContent === status, 'translation');
    ensure(d.documentElement.dir === dir && get('Table').caption.textContent === status, 'labels');
    const labels = d.querySelectorAll('.privacy-badge > [data-i18n$="_PRIVACY"], .tool-faq-item h3');
    ensure(labels.length === (toJson ? 9 : 8), 'labels');
    for (const node of labels) {
        const expected = strings[node.dataset.i18n];
        ensure(expected && expected.trim() && expected === node.textContent, 'translation');
    }
    ensure(val('Input') === sample && get('DownloadBtn').getAttribute('aria-label') === strings.TOOL_CJ_DOWNLOAD_NAME,
        'active-language');
    if (toJson) {
        d.querySelector('label[for=cjParseTypes]').click();
        ensure(JSON.parse(val('Output'))[0].pieces === 8, 'selection');
    } else {
        ensure(get('RowPath').options[0].text === strings.TOOL_CJ_ONE_ROW, 'translation');
        ui.select('RowPath','');
        ensure(ui.rows().length === 2, 'selection');
    }
    if (dir === 'rtl') {
        ui.choose(sample.replace('Bonn', 'Bonn' + 'j'.repeat(260)));
        await ui.done('j'.repeat(260));
        const scroller = get('TableWrap');
        ensure(scroller.scrollWidth > scroller.clientWidth && get('Table').caption.textContent === get('Status').textContent, 'layout');
    }
    await d.fonts.ready;
    for (const button of [get('OpenBtn'),get('Delimiter'),get('DownloadBtn')]) {
        const rect = button.getBoundingClientRect();
        ensure(rect.height >= 44 && rect.width >= 44, 'bounds');
    }
    ensure(d.documentElement.scrollWidth <= d.documentElement.clientWidth + 1, 'overflow');
}

export async function help(frame) {
    for (const page of pages) {
        const ui = await openPage(frame, page);
        const rows = [...ui.d.querySelectorAll('.tool-faq-item')];
        ensure(rows.length === (toJson ? 8 : 7), 'labels');
        for (const row of rows) {
            row.querySelector('summary').click();
            ensure(row.open && row.querySelector('p').getClientRects().length && row.querySelector('p').textContent.trim(), 'labels');
        }
        for (const dest of ['json-formatter','json-compare',toJson ? 'json-to-csv' : 'csv-to-json']) {
            for (const area of ['.tool-guide ', '.tool-faq ']) {
                ensure(ui.d.querySelector(area + 'a[href$="' + dest + '.html"]'), 'navigation');
            }
        }
        ui.choose(sample);
        await ui.done();
    }
}
