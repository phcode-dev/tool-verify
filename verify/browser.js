import { cases } from './plan.js';
import {
    frame, read, source, result, editor, rendered, state, ready, check, until, press,
    open, pending, lines, paste, assertResult, checkFile
} from './entry.js';
import { labels, change, pageBundlesOnly } from './locales.js';
import { setIndent, checkActionRows } from './controls.js';
import { checkSettings } from './journeys.js';

function emptyResult(doc) {
    return !result(doc).value && read(doc, '#htmlFormatterDownloadBtn').disabled &&
        read(doc, '#htmlFormatterCopyOutputBtn').disabled && read(doc, '#htmlFormatterPreviewBtn').disabled &&
        read(doc, '#htmlFormatterAdvisory').hidden;
}

const tests = {
    'responsive-options': checkSettings,
    async 'start-in-textarea'() {
        const doc = await open({ delayed: true });
        const initial = '<article><h2>Night sky</h2></article>';
        const expected = '<article>\n  <h2>Night sky</h2>\n</article>';
        const actions = ['#htmlFormatBtn', '#htmlMinifyBtn', '#htmlSampleBtn', '#htmlFormatterClearBtn']
            .map(selector => read(doc, selector));
        await pending(0, async () => {
            const area = source(doc);
            await until(() => area.offsetWidth && actions.every(button => button.offsetWidth), 'initial');
            check(actions.every(button => button.disabled), 'initial');
            check(!editor(doc) && !area.disabled && !area.readOnly, 'initial');
            area.focus();
            area.value = initial;
            area.setSelectionRange(initial.length, initial.length);
            area.dispatchEvent(new doc.defaultView.Event('input', { bubbles: true }));
            area.blur();
        });
        await pending(2, async () => {
            await until(() => actions.every(button => !button.disabled), 'initial');
            check(!editor(doc) && source(doc).offsetWidth && source(doc).value === initial, 'sync');
            press(doc, '#htmlFormatBtn');
            await until(() => result(doc).offsetWidth && result(doc).readOnly &&
                result(doc).value === expected, 'preview');
        });
        await until(() => ready(doc) && editor(doc)?.offsetWidth && rendered(doc)?.offsetWidth, 'initial');
        check(!source(doc).offsetWidth && !result(doc).offsetWidth, 'sync');
        check(editor(doc).isContentEditable && !rendered(doc).isContentEditable, 'selection');
        for (const pane of [editor(doc), rendered(doc)]) {
            check(pane.closest('[data-clarity-mask="true"]') &&
                (pane.getAttribute('aria-label') || read(doc, '#' + pane.getAttribute('aria-labelledby'))?.textContent.trim()), 'labels');
        }
        await assertResult(doc, initial, expected);
        const addition = '<p>Vénus</p>';
        await paste(doc, addition);
        await until(() => emptyResult(doc), 'reset');
        press(doc, '#htmlFormatBtn');
        const final = expected + '\n' + addition;
        await assertResult(doc, initial + addition, final);
        await checkFile(doc, final);
    },

    async 'spanish-feedback'() {
        const doc = await open({ locale: 'es', delayed: true });
        const sample = '<aside>Sol</aside>';
        let failure, success;
        await pending(1, async () => {
            await until(() => editor(doc) && rendered(doc), 'initial');
            check(!ready(doc), 'initial');
            press(doc, '#htmlFormatBtn');
            const error = read(doc, '#htmlFormatterError');
            check(error.offsetWidth && emptyResult(doc), 'recovery');
            failure = error.textContent.trim();
            await paste(doc, sample);
            press(doc, '#htmlFormatBtn');
            await assertResult(doc, sample, sample);
            success = state(doc).textContent.trim();
            check(!ready(doc), 'initial');
        });
        await until(() => ready(doc)?.dataset.lang === 'es', 'language');
        const es = await labels('es');
        check(failure.includes(es.HTML_FORMATTER_EMPTY_ERROR) && success === es.HTML_FORMATTER_STATUS_FORMATTED &&
            state(doc).textContent.trim() === success, 'translation');
        await assertResult(doc, sample, sample);
        pageBundlesOnly(doc, 'es');
    },

    async 'advisory-locales'() {
        const doc = await open();
        const fragment = "<nav>\n  <a title='Winter";
        setIndent(doc, 4);
        await paste(doc, fragment);
        press(doc, '#htmlFormatBtn');
        await assertResult(doc, fragment, fragment, true);
        const count = state(doc).textContent.match(/\d+/)?.[0];
        check(Number(count) > 0, 'initial');
        for (const locale of ['de', 'ar']) {
            const translated = await change(doc, locale);
            check(state(doc).textContent.trim() === translated.HTML_FORMATTER_STATUS_ISSUES.replace('{0}', count), 'translation');
            check(read(doc, '#htmlIndentStyle').value === '4', 'selection');
            await assertResult(doc, fragment, fragment, true);
            pageBundlesOnly(doc, locale);
        }
    },

    async 'help-sections'() {
        const doc = await open({ width: 320 });
        for (const lang of ['en', 'ar', 'ml', 'ru']) {
            const dict = lang === 'en' ? await labels(lang) : await change(doc, lang);
            check(doc.documentElement.lang === lang, 'language');
            await checkActionRows(doc, dict);
            const expand = dict.PRICING_FAQ_EXPAND_ALL;
            const collapse = dict.PRICING_FAQ_COLLAPSE_ALL;
            check(expand && collapse && expand !== collapse, 'translation');
            for (const name of ['.tool-guide', '.tool-faq']) {
                const group = read(doc, name);
                const other = read(doc, name === '.tool-guide' ? '.tool-faq' : '.tool-guide');
                const controls = Array.from(group.querySelectorAll('details'));
                const toggle = read(group, '.tool-accordion-toggle');
                const shows = label => toggle.title === label && toggle.getAttribute('aria-label') === label;
                const isolated = () => !read(other, 'details[open]');
                check(toggle.offsetWidth >= 44 && toggle.offsetHeight >= 44 && controls.length >= 2, 'bounds');
                check(shows(expand), 'labels');
                press(group, 'summary');
                check(controls[0].open && isolated(), 'controls');
                press(group, 'summary');
                toggle.click();
                await until(() => controls.every(item => item.open) && shows(collapse), 'labels');
                check(isolated());
                toggle.click();
                await until(() => controls.every(item => !item.open) && shows(expand), 'labels');
                check(isolated());
            }
            pageBundlesOnly(doc, lang);
        }
    },

    async 'broken-markup'() {
        const doc = await open();
        const sample = '<section>\n    <img alt="Autumn';
        await paste(doc, sample);
        press(doc, '#htmlFormatBtn');
        await assertResult(doc, sample, sample, true);
        const answer = read(doc, '.tool-faq [data-i18n="HTML_FORMATTER_FAQ_A1"]');
        const question = answer.closest('details');
        press(question, 'summary');
        await until(() => question.open && answer.offsetHeight, 'layout');
        check(answer.textContent.trim() === (await labels('en')).HTML_FORMATTER_FAQ_A1 &&
            answer.textContent.includes('preserved verbatim'), 'labels');
    },

    async 'repair-markup'() {
        const doc = await open();
        const prefix = '<article>\n  <h2 title="Blue sky';
        await paste(doc, prefix);
        press(doc, '#htmlMinifyBtn');
        await assertResult(doc, prefix, prefix, true);
        const suffix = '">Moon</h2>\n</article>';
        await paste(doc, suffix);
        await until(() => emptyResult(doc), 'reset');
        press(doc, '#htmlMinifyBtn');
        await assertResult(doc, prefix + suffix, '<article> <h2 title="Blue sky">Moon</h2> </article>');
        press(doc, '#htmlFormatterClearBtn');
        check(emptyResult(doc) && !source(doc).value && state(doc).dataset.state === 'idle', 'reset');
    },

    async 'preview-once'() {
        const doc = await open({ width: 375 });
        const sample = '<article><h2>Sky chart</h2></article>';
        const expected = '<article>\n  <h2>Sky chart</h2>\n</article>';
        await paste(doc, sample);
        press(doc, '#htmlFormatBtn');
        await assertResult(doc, sample, expected);
        const previewButton = read(doc, '#htmlFormatterPreviewBtn');
        check(previewButton.offsetWidth && !previewButton.disabled);
        // Run the click in the frame that owns the relative navigation.
        // Calling it directly from this parent changes the base URL in WebKit.
        doc.defaultView.setTimeout(previewButton.click.bind(previewButton), 0);
        const switched = old => {
            const next = frame.contentDocument;
            return next && next !== old && next.location.pathname === '/tools/html-viewer.html' && read(next, '#htmlInput');
        };
        await until(() => switched(doc), 'navigation');
        const viewer = frame.contentDocument;
        await until(() => read(viewer, '#previewStatus')?.dataset.state === 'updated', 'preview');
        // The preview may finish before the viewer's language request. Let the
        // page finish initializing before testing one-time consumption.
        await until(() => ready(viewer), 'language');
        check(read(viewer, '#htmlInput').value === expected, 'sync');
        const preview = read(viewer, '#htmlPreview');
        check(preview.offsetWidth && preview.hasAttribute('sandbox') &&
            !preview.sandbox.contains('allow-scripts') && !preview.sandbox.contains('allow-same-origin'), 'preview');
        // The preview has a separate origin. Inspect only its visible frame,
        // ready status and supplied document, never its protected contents.
        const parsed = new DOMParser().parseFromString(preview.srcdoc, 'text/html');
        check(read(parsed, 'article > h2')?.textContent === 'Sky chart', 'preview');
        for (const video of viewer.querySelectorAll('video[poster]')) {
            if (new URL(video.poster).origin !== location.origin) continue;
            const poster = await fetch(video.poster);
            check(poster.ok && poster.headers.get('content-type')?.startsWith('image/') &&
                (await poster.blob()).size > 0, 'preview');
        }
        viewer.location.reload();
        await until(() => switched(viewer) && frame.contentDocument.readyState === 'complete', 'navigation');
        const fresh = frame.contentDocument;
        await until(() => ready(fresh), 'language');
        check(!read(fresh, '#htmlInput').value && !read(fresh, '#htmlPreview').srcdoc, 'reset');
    }
};

// Reuse each language page for its four input variants. Require a successful
// clear between samples so no previous result can satisfy a later check.
let samples;
async function exercise({ mark, size, finished }) {
    const locale = { 2: 'fr', 4: 'pt-br', tabs: 'de' }[size];
    if (samples?.locale === locale) {
        press(samples.doc, '#htmlFormatterClearBtn');
        await until(() => emptyResult(samples.doc) && !source(samples.doc).value, 'reset');
    } else {
        samples = { locale, doc: await open({ locale }) };
    }
    const { doc } = samples;
    check(ready(doc).dataset.lang === locale, 'language');
    setIndent(doc, size);
    const attribute = '<h2 data-info=' + mark + '9 > 4';
    const title = attribute + mark + '>Dusk</h2>';
    const text = finished ? '<article>' + title + '</article>' : '<article>\n   ' + attribute;
    const pad = size === 'tabs' ? '\t' : ' '.repeat(size);
    const expected = finished ? '<article>\n' + pad + title + '\n</article>' : text;
    await paste(doc, text);
    press(doc, '#htmlFormatBtn');
    await assertResult(doc, text, expected, !finished);
}

const rows = [];
for (const item of cases) {
    let status = 'pass';
    try {
        if (item.mark) await exercise(item);
        else await tests[item.id]();
    } catch (error) {
        status = error.message && error.message !== 'pass' ? error.message : 'browser';
    }
    rows.push({ id: item.id, status });
    await fetch('/progress/' + rows.length);
}
await fetch('/done', { method: 'POST', body: JSON.stringify(rows) });
