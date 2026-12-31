import { ensure, waitFor, view, sample, spaced } from './controls.js';
import { pages, slug } from './plan.js';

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
    const {d,get,val} = ui;
    ui.frame.width = 320;
    const messages = await fetch('/strings/translated/pages/tools/' + slug + '/' + code + '.json');
    ensure(messages.ok, 'translation');
    const { dir, strings } = await messages.json();
    ui.choose();
    await ui.done();
    ui.click('TreeTab');
    await ui.language(code);
    await waitFor(() => get('Status').textContent === strings.TOOL_XML_READY, 'translation');
    ensure(d.documentElement.dir === dir && !get('Tree').hidden && get('Tree').textContent.includes('Ink & paper'), 'labels');
    const labels = d.querySelectorAll('.privacy-badge > [data-i18n$="_PRIVACY"], .tool-faq-item h3');
    ensure(labels.length === 9, 'labels');
    for (const node of labels) {
        const expected = strings[node.dataset.i18n];
        ensure(expected && expected.trim() && expected === node.textContent, 'translation');
    }
    ensure(val('Input') === sample && val('Output') === spaced(), 'active-language');
    await d.fonts.ready;
    const targets = [...d.querySelectorAll('.xml-workbench :is(button,select,summary,.tool-file-action)')]
        .filter(node => node.getClientRects().length);
    ensure(targets.length >= 8, 'controls');
    for (const node of targets) {
        const r = node.getBoundingClientRect();
        ensure(Math.min(r.height,r.width) >= 43.99 && r.left >= -1 && r.right <= ui.w.innerWidth + 1, 'bounds');
    }
    ensure(d.documentElement.scrollWidth <= d.documentElement.clientWidth + 1, 'overflow');
    ui.click('CodeTab');
    ui.click('MinifyBtn');
    await ui.done(sample + '\n');
    await ui.save('shelf.pack_minified.xml', sample + '\n');
}
