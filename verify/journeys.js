import { ensure, waitFor, pause, sample, spaced } from './controls.js';
import { pages } from './plan.js';
import { openPage } from './locales.js';

async function prepared(ui) {
    ui.choose();
    await ui.done();
    ensure(ui.val('Input') === sample, 'selection');
}
function collapse(ui) {
    ui.click('TreeTab');
    const branch = ui.get('Tree').querySelector('details');
    ensure(branch && branch.open, 'preview');
    branch.querySelector('summary').click();
    ensure(!branch.open && ui.get('Tree').textContent.includes('Ink & paper'), 'preview');
    return branch;
}
function retained(ui, branch) {
    ensure(!ui.get('Tree').hidden && ui.get('Tree').contains(branch) && !branch.open, 'reset');
    ensure(ui.val('Input') === sample && ui.val('Indent') === '4' && ui.val('Output') === spaced(4), 'active-language');
}

export const journeys = {
    async sample(ui) {
        ui.click('ExampleBtn');
        await waitFor(() => !ui.get('DownloadBtn').disabled);
        ensure(ui.val('Output').includes('<title>Phoenix Notes</title>'), 'preview');
        await ui.save('formatted.xml', ui.val('Output'));
        for (const page of pages) {
            const current = await openPage(ui.frame,page);
            const questions = [...current.d.querySelectorAll('.tool-faq-item')];
            ensure(questions.length === 8, 'labels');
            for (const question of questions) {
                if (!question.open) question.querySelector('summary').click();
                ensure(question.open && question.querySelector('p')?.textContent.trim(), 'labels');
            }
            current.click('ExampleBtn');
            await waitFor(() => current.val('Output').includes('Phoenix Notes'));
        }
    },
    async spacing(ui) {
        await prepared(ui);
        const branch = collapse(ui);
        ui.indent(4);
        retained(ui,branch);
        ui.click('CodeTab');
        await ui.save('shelf.pack_formatted.xml',spaced(4));
    },
    async translate(ui) {
        await prepared(ui);
        ui.indent(4);
        const branch = collapse(ui);
        await ui.language('es');
        const bundle = await (await fetch(pages[0].delays[5])).json();
        await waitFor(() => ui.get('Status').textContent === bundle.strings.TOOL_XML_READY, 'translation');
        retained(ui,branch);
        ui.click('CodeTab');
        await ui.save('shelf.pack_formatted.xml',spaced(4));
    },
    async navigate(ui) {
        ui.d.querySelector('button.language-option[data-lang=es]').click();
        await waitFor(() => {
            const next = ui.frame.contentDocument;
            return next && next !== ui.d && next.readyState === 'complete' &&
                next.location.pathname === pages[1].path && next.documentElement.lang === 'es';
        }, 'navigation');
    },
    async 'keep-good-file'(ui) {
        await prepared(ui);
        const broken = new Uint8Array([60,110,62,0xf5,60,47,110,62]);
        for (const [content,name] of [
            ['<z/>','book.txt'], ['f'.repeat(2097153)], [broken], ['<z></t>'], ['<!DOCTYPE box><box/>'], ['\n  ']
        ]) {
            ui.choose(content,'choose',name);
            await waitFor(() => ui.get('Error').getClientRects().length && !ui.get('DownloadBtn').disabled, 'recovery');
            ensure(ui.val('Input') === sample, 'selection');
            await ui.save('shelf.pack_formatted.xml',spaced());
        }
        ui.choose('<done/>');
        await ui.done('<done/>\n');
    },
    async 'copy-refused'(ui) {
        await prepared(ui);
        let denied = false, second = false;
        Object.defineProperty(ui.w.navigator,'clipboard',{value:{
            async writeText() { denied = true; throw Error('declined'); }
        }});
        ui.d.execCommand = action => { second = action === 'copy'; return false; };
        ui.click('CopyBtn');
        await waitFor(() => ui.d.querySelector('.visible[data-i18n=JSON_TREE_COPY_ERROR]'), 'copy');
        ensure(denied && second && ui.get('OutputCode').getClientRects().length, 'copy');
        await ui.save('shelf.pack_formatted.xml',spaced());
        ui.click('ClearBtn');
        ensure(!ui.d.querySelector('.visible[data-i18n=JSON_TREE_COPY_ERROR]'), 'reset');
    },
    async overtake(ui) {
        for (const task of ['erase','type','file']) {
            ui.click('ClearBtn');
            await prepared(ui);
            let release;
            const slow = new ui.w.File(['<delayed/>'],'pending.xml');
            const original = slow.arrayBuffer.bind(slow);
            slow.arrayBuffer = () => new Promise(resolve => { release = () => resolve(original()); });
            ui.choose(slow);
            await waitFor(() => release && ui.get('DownloadBtn').disabled, 'initial');
            if (task === 'erase') ui.click('ClearBtn');
            else if (task === 'type') ui.write('<edited/>');
            else ui.choose('<current/>');
            release();
            if (task === 'file') await ui.done('<current/>\n');
            await pause(275);
            ensure(ui.val('Input') === ({erase:'',type:'<edited/>',file:'<current/>'})[task], 'recovery');
            if (task === 'erase') ensure(ui.get('DownloadBtn').disabled && !ui.val('Output'), 'reset');
            // Shortening the input schedules a fresh automatic format.
            if (task === 'type') {
                await ui.done('<edited/>\n');
                await ui.save('shelf.pack_formatted.xml', '<edited/>\n');
            }
        }
    },
    async roundtrip(ui) {
        const value = 'em dash — '.repeat(34);
        const raw = '<?xml version="1.0" encoding="UTF-8"?><?layout print?><s label="one&#10;two"><item>' +
            value + '</item><text>North <b>and</b> South</text><blank> </blank><note><![CDATA[a<b]]></note></s>';
        ui.choose(raw);
        await waitFor(() => !ui.get('DownloadBtn').disabled);
        for (const version of ['formatted','minified']) {
            if (version === 'minified') ui.click('MinifyBtn');
            const xml = await ui.save('shelf.pack_' + version + '.xml',ui.val('Output'));
            ensure(xml.split('<?layout print?>').length === 2, 'sync');
            const tree = new DOMParser().parseFromString(xml,'application/xml');
            ensure(tree.documentElement.getAttribute('label') === 'one\ntwo', 'preview');
            for (const [tag,expected] of Object.entries({item:value,text:'North and South',blank:' ',note:'a<b'})) {
                ensure(tree.querySelector(tag)?.textContent === expected, 'preview');
            }
        }
    },
    async repair(ui) {
        ui.choose('<incomplete>');
        await waitFor(() => ui.get('Error').getClientRects().length, 'controls');
        ensure(ui.val('Input') === '<incomplete>' && ui.get('DownloadBtn').disabled, 'reset');
        ui.write('<good/>');
        ui.click('FormatBtn');
        await ui.done('<good/>\n');
        ui.write('<good>');
        ensure(ui.get('CopyBtn').disabled && ui.get('DownloadBtn').disabled, 'reset');
        ui.click('ClearBtn');
        await prepared(ui);
    },
    async landscape(ui) {
        const raw = '<s>' + '<item>Sample</item>'.repeat(90) + '</s>';
        ui.choose(raw);
        await waitFor(() => !ui.get('DownloadBtn').disabled);
        ui.click('TreeTab');
        const tree = ui.get('Tree');
        for (const [width,height] of [[844,390],[375,770]]) {
            ui.frame.width = width;
            ui.frame.height = height;
            await waitFor(() => ui.w.innerWidth === width, 'layout');
            ensure(ui.d.documentElement.scrollWidth <= width + 1 && !tree.hidden, 'layout');
            tree.scrollTop = tree.scrollHeight;
            ensure(tree.scrollTop > 0 && ui.get('CodeTab').getClientRects().length, 'overflow');
        }
    }
};
