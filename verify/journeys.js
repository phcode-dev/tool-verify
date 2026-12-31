import { requireThat as ok, until } from './controls.js';
import { visit, state, waitSlot, release, rendered } from './entry.js';
import { change } from './locales.js';
import { pages } from './plan.js';

const green = '<p>Found a fern</p>';
const clash = '<p id="oak">One</p>\n<p id="oak">Two</p>';
const editor = ui => ui.doc.querySelector('.cm-content');
const quantity = ui => ui.get('hvList').querySelectorAll('li').length;
async function focusIssue(ui, last = false) {
    const rows = ui.get('hvList').querySelectorAll('button');
    rows[last ? rows.length-1 : 0].click();
    await until(() => ui.doc.activeElement === editor(ui) && ui.doc.querySelector('.cm-selectionBackground'), 'selection');
}
async function examples(ui, item) {
    const options = {
        good:[green], clash:[clash,'no-dup-id'],
        nest:['<article><em>Trail','close-order'],
        parent:['<ol><aside>Sign</aside></ol>','element-permitted-content'],
        repeated:['<p id="tree" id="park">Walk</p>','no-dup-attr']
    };
    const [body,rule] = options[item.kind];
    const src = item.wrap === 'piece' ? body :
        '<!doctype html><html lang="en"><head><title>Trail</title></head><body>\n'+body+'\n</body></html>';
    if (item.method === 'open') ui.load(src);
    else ui.paste(src);
    await state(ui,rule ? 'Findings' : 'Clean');
    ok(ui.input.value === src && ui.name.textContent === (item.method === 'open' ? 'blue.html' : 'index.html'));
    const issues = [...ui.get('hvList').querySelectorAll('code')].map(el => el.textContent);
    ok(rule ? issues.includes(rule) : !issues.length, 'preview');
    if (rule === 'no-dup-id') {
        ok(ui.get('hvList').querySelector('strong').textContent === 'Line '+(item.wrap === 'piece' ? 2 : 3)+', column 8','selection');
    }
}
async function refuse(ui) {
    Object.defineProperty(ui.win.navigator,'clipboard',{ value:undefined, configurable:true });
    ui.doc.execCommand = () => false;
    ui.click('hvCopy');
    const alert = () => ui.get('hvPanel').querySelector('.tool-error.visible');
    await until(alert,'copy');
    return alert().textContent;
}
async function notices(frame) {
    const spanish = pages.find(page => page.lang === 'es');
    await visit(frame, spanish, async ui => {
        await waitSlot(7);
        try {
            const strings = Object.fromEntries([...ui.doc.querySelectorAll('[hidden][data-i18n]')].map(el =>
                [el.dataset.i18n,el.textContent]));
            ok(strings.TOOLS_COPIED && strings.TOOLS_COPIED !== 'Copied!' && strings.JSON_TREE_COPY_ERROR &&
                strings.JSON_TREE_DOWNLOAD_ERROR, 'translation');
            ui.load(green);
            await state(ui,'Clean');
            let result;
            Object.defineProperty(ui.win.navigator,'clipboard',{configurable:true,
                value:{writeText: async value => { result = value; }}});
            ui.click('hvCopy');
            await until(() => ui.doc.querySelector('.tool-sr-live').textContent === strings.TOOLS_COPIED,'copy');
            ok(result === green);
            ok(await refuse(ui) === strings.JSON_TREE_COPY_ERROR, 'copy');
            ui.click('hvClear');
            ui.load(green);
            await state(ui,'Clean');
            ui.win.URL.createObjectURL = () => { throw Error('unavailable'); };
            ui.click('hvDownload');
            ok(ui.doc.querySelector('.tool-error.visible').textContent === strings.JSON_TREE_DOWNLOAD_ERROR);
            ui.click('hvClear');
            ok(!ui.doc.querySelector('.tool-error.visible'));
        } finally { await release(7); }
    });
}

export async function task(ui, item) {
    const id = item.target ? 'to-preview' : item.id;
    const { frame, doc, input, get, load, name, paste, click } = ui;
    if (item.kind) return examples(ui,item);
    if (id === 'early-notice') return notices(frame);
    if (id === 'retry-check') {
        ok(get('hvPanel').dataset.state === 'Failed' && get('hvDownload').disabled && !quantity(ui));
        const previous = input.value;
        click('hvRetry');
        await state(ui,'Findings');
        return ok(input.value === previous && quantity(ui) === 1, 'recovery');
    }
    if (id === 'text-only') {
        ok(!input.hidden && !editor(ui));
        get('hvList').querySelector('button').click();
        ok(input.value.slice(input.selectionStart,input.selectionEnd) === 'r', 'selection');
        const fixed = input.value.replace('id="r"', 'id="garden"');
        ui.type(fixed);
        await state(ui,'Clean');
        return ok(input.value === fixed && !quantity(ui), 'recovery');
    }
    if (id === 'twice' || id === 'focus') {
        for (let round = 0; round < (id === 'twice' ? 2 : 1); round++) {
            get('hvExample').focus();
            click('hvExample');
            await state(ui,'Findings');
            ok(get('hvList').querySelector('strong').textContent === 'Line 4, column 10');
            await focusIssue(ui);
            paste('afternoon');
            await state(ui,'Clean');
            ok(input.value.includes('id="afternoon"'));
        }
        if (id === 'focus') {
            click('hvClear');
            ok(doc.activeElement === editor(ui), 'selection');
            paste(green);
            await state(ui,'Clean');
            ok(input.value === green);
        }
        return;
    }
    if (id === 'no-execution') {
        const image = '/unused-image-test.png';
        const scripts = get('hvPanel').querySelectorAll('script').length;
        paste('<script>window.renderedContent=true</script><img alt="Tree" src="'+image+'">');
        await state(ui,'Clean');
        ok(!ui.win.renderedContent && !get('hvPanel').querySelector('img'));
        ok(get('hvPanel').querySelectorAll('script').length === scripts);
        for (const id of ['hvFile','hvName','hvEditor','hvList','hvError','hvStatus']) {
            ok(get(id).dataset.clarityMask === 'true', 'controls');
        }
        ok(!get('hvPanel').hasAttribute('data-clarity-mask') && editor(ui).closest('[data-clarity-mask="true"]'));
        ok(!ui.win.performance.getEntriesByType('resource').some(r => r.name.endsWith(image)));
        return;
    }
    if (id === 'size') {
        const exact = '<p>' + 'é'.repeat(131068) + '*</p>';
        ok(new Blob([exact]).size === 262144);
        load(exact);
        await state(ui,'Clean');
        load(exact + 'x', 'bigger.htm');
        await until(() => get('hvError').textContent.includes('256'));
        return ok(input.value === exact && name.textContent === 'blue.html');
    }
    if (id === 'limit-list') {
        load('<p id="bud">Tulip</p>\n'.repeat(108));
        await state(ui,'Findings');
        ok(quantity(ui) === 100 && get('hvStatus').textContent.includes('107') && get('hvHint').textContent.includes('100'));
        await focusIssue(ui,true);
        paste('newid');
        await until(() => get('hvStatus').textContent.includes('106'));
        ok(get('hvList').lastElementChild.innerText.includes('Line 102'));
        load(green);
        await state(ui,'Clean');
        return ok(!quantity(ui));
    }
    if (['translate','seek','export','to-preview','replace'].includes(id)) {
        const prefix = id === 'seek' ? '<!-- 🍃 -->\n'.repeat(80) : '';
        load(prefix+clash,'Spring.É.HTM');
        await state(ui,'Findings');
        if (id === 'replace') {
            load(green,'after.htm');
            await state(ui,'Clean');
            editor(ui).focus();
            ui.doc.execCommand('undo');
            await new Promise(resolve => requestAnimationFrame(resolve));
            return ok(!quantity(ui) && input.value === green && name.textContent === 'after.htm');
        }
        await focusIssue(ui);
        if (id === 'translate') {
            await change(ui,'es');
            ok(get('hvList').querySelector('code').textContent === 'no-dup-id');
            ok(editor(ui).closest('.cm-editor').querySelector('.cm-selectionBackground'), 'selection');
        }
        ok(quantity(ui) === 1 && input.value === prefix+clash && name.textContent === 'Spring.É.HTM');
        paste('elm');
        await state(ui,'Clean');
        const changeTo = prefix + clash.replace('oak">Two', 'elm">Two');
        ok(input.value === changeTo && !quantity(ui));
        if (id === 'export') await ui.download('hvDownload','Spring.É_checked.html',changeTo);
        if (id === 'to-preview') {
            click('hvPreview');
            const arrived = () => frame.contentDocument?.getElementById('htmlInput');
            await until(() => arrived()?.value === changeTo, 'navigation');
            const page = frame.contentDocument;
            const start = item.target || pages[0];
            ok(page.location.pathname === start.path.replace('html-validator.html','html-viewer.html'));
            await until(() => page.documentElement.lang.toLowerCase() === start.lang, 'language');
            await until(() => !page.getElementById('previewViewport').hidden &&
                page.getElementById('htmlPreview').srcdoc.includes('id="elm"'), 'preview');
            ok(page.getElementById('sourceFilename').textContent === 'Spring.É_checked.html','labels');
            frame.src = page.location.pathname;
            await until(() => frame.contentDocument !== page && arrived()?.value === '' &&
                frame.contentDocument.readyState === 'complete','reset');
        }
        return;
    }
    load(green);
    await state(ui,'Clean');
    if (id === 'copy-denied') {
        ok(await refuse(ui) && input.value === green);
        click('hvClear');
        return ok(!get('hvPanel').querySelector('.tool-error.visible'));
    }
    if (id === 'encoding') {
        for (const bytes of [[226,40,161],[60,0,62]]) {
            load(new Uint8Array(bytes),'wrong.html');
            await until(() => get('hvError').textContent.includes('UTF-8'));
            ok(name.textContent === 'blue.html' && input.value === green);
            load(green);
            await until(() => get('hvError').hidden);
            await state(ui,'Clean');
        }
        return;
    }
    if (id === 'boundaries') {
        load('<style>b { opacity: bad }</style><form><input type="email" value="fern"></form>','note.htm');
        await until(() => name.textContent === 'note.htm');
        await state(ui,'Clean');
        return ok(!quantity(ui));
    }
    if (id === 'addresses') {
        for (const address of ['https://example.test/','http://example.test/page','www.example.test']) {
            click('hvClear');
            paste(address);
            await state(ui,'Address');
            ok(!quantity(ui) && get('hvPreview').disabled);
        }
        ok(!ui.win.performance.getEntriesByType('resource').some(r => r.name.includes('example.test')));
        click('hvClear');
        paste('<a href="https://example.test/">Fern</a>');
        return state(ui,'Clean');
    }
    ok(id === 'blank');
    click('hvClear');
    ok(name.textContent === 'index.html' && input.value === '');
    paste('   ');
    await until(() => input.value === '   ');
    await state(ui,'Ready');
    ok(['hvCopy','hvPreview','hvDownload'].every(key => get(key).disabled));
}
