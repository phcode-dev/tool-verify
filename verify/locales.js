import { ensure, waitFor, view } from './controls.js';
import { pages } from './plan.js';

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
    const { d, get, hit, value } = ui;
    ui.frame.width = 320;
    const response = await fetch('/strings/translated/pages/tools/json-formatter/' + code + '.json');
    ensure(response.ok, 'translation');
    const { dir, strings } = await response.json();
    ui.choose('{"fruit":"apricot"}');
    await ui.done('{\n  "fruit": "apricot"\n}');
    await ui.language(code);
    await waitFor(() => get('jsonStatus').textContent === strings.TOOL_JSON_FORMATTER_VALID, 'translation');
    ensure(d.documentElement.dir === dir && get('jsonTreeTab').textContent === strings.JSON_TREE_TREE, 'labels');
    const labels = d.querySelectorAll('.privacy-badge > [data-i18n^="TOOL_JSON_"], .tool-faq-item [data-i18n]');
    ensure(labels.length === 13, 'labels');
    for (const node of labels) {
        const expected = strings[node.dataset.i18n];
        ensure(expected && expected.trim() && expected === node.textContent, 'translation');
    }
    hit('jsonTreeTab');
    await ui.search('apricot', '/fruit');
    ensure(value('jsonInput') === '{"fruit":"apricot"}' && !get('jsonCopyPath').disabled, 'active-language');
    await d.fonts.ready;
    const panel = get('jsonTreePanel').getBoundingClientRect();
    const bottom = d.querySelector('.json-selection').getBoundingClientRect().bottom;
    ensure(bottom <= panel.bottom + 1 && get('jsonTree').clientHeight >= 98, 'tree-size');
    const actions = ['jsonOpenBtn','jsonCodeTab','jsonTreeTab','formatBtn','validateBtn','minifyBtn','jsonCollapseBtn'];
    for (const id of actions) {
        const button = get(id), rect = button.getBoundingClientRect();
        ensure(rect.height >= 44 && rect.width >= 44, 'bounds');
        ensure(button.scrollWidth <= button.clientWidth + 1 && rect.left >= 0 &&
            rect.right <= d.documentElement.clientWidth + 1, 'action-label');
    }
    ensure(d.documentElement.scrollWidth <= d.documentElement.clientWidth + 1, 'overflow');
}

export async function help(frame) {
    for (const page of pages) {
        const ui = await openPage(frame, page);
        const rows = [...ui.d.querySelectorAll('.tool-faq-item')];
        const graph = JSON.parse(ui.d.querySelector('script[type="application/ld+json"]').textContent)['@graph'];
        const answers = graph.find(node => node['@type'] === 'FAQPage').mainEntity;
        ensure(rows.length === 6 && answers.length === rows.length, 'labels');
        for (const [index, row] of rows.entries()) {
            row.querySelector('summary').click();
            ensure(row.open && row.querySelector('p').textContent === answers[index].acceptedAnswer.text &&
                row.querySelector('h3').textContent === answers[index].name, 'translation');
        }
        ui.choose('[ 4, "blue plum" ]');
        await ui.done('[\n  4,\n  "blue plum"\n]');
        ui.hit('minifyBtn');
        await ui.done('[4,"blue plum"]');
    }
}
