import { requireThat as ok, until } from './controls.js';
import { sample, cells, compare, grid, picture, visit, finish } from './entry.js';
import { sizes, change } from './locales.js';

function set(ui, id, text) {
    const elem = ui.get(id);
    elem.value = text;
    elem.dispatchEvent(new ui.win.Event(elem.tagName === 'SELECT' ? 'change' : 'input', { bubbles:true }));
}

async function combinations(ui, mode) {
    const bit = name => mode.includes(name);
    const sheet = bit('tabs') ? sample.replaceAll(',', '\t') : sample;
    if (bit('file')) ui.load(sheet, bit('tabs') ? 'swatch.tsv' : 'swatch.csv');
    else ui.type(sheet);
    await finish(ui);
    if (bit('side')) ui.click('htColumn');
    if (!bit('colors')) ui.click('htStyle');
    if (!bit('titles')) ui.click('htHeader');
    if (bit('legend')) set(ui,'htCaption','Ink & paper');
    await finish(ui);
    const { saved } = await ui.save(bit('file') ? 'swatch_table.html' : 'table.html');
    for (const root of [saved.body, ui.get('htPreview')]) {
        compare(root);
        const table = root.querySelector('table');
        ok(table.rows.length === 3, 'preview');
        ok(Boolean(root.querySelector('[style]')) === bit('colors'), 'css');
        ok((table.caption?.textContent || '') === (bit('legend') ? 'Ink & paper' : ''), 'labels');
        for (const row of table.rows) {
            ok(row.cells.length === 2);
            for (const cell of row.cells) {
                const axis = bit('titles') && row.rowIndex === 0 ? 'col' : bit('side') && cell.cellIndex === 0 ? 'row' : '';
                ok(cell.tagName === (axis ? 'TH' : 'TD') && (cell.getAttribute('scope') || '') === axis, 'labels');
            }
        }
    }
}

function drop(ui, text = sample, name = 'swatch.csv', target = ui.input) {
    const dataTransfer = ui.data(text, name);
    for (const type of ['dragover','drop']) {
        ok(!target.dispatchEvent(new ui.win.DragEvent(type,{ dataTransfer, bubbles:true, cancelable:true })), 'events');
    }
    const file = dataTransfer.files[0];
    dataTransfer.items.clear();
    return file;
}

export async function task(ui, item) {
    if (item.id === 'path-equivalence') {
        const csv = 'Street,Number\nBay,060';
        for (const fromDisk of [true, false]) {
            const view = fromDisk ? ui : await visit(ui.frame);
            if (fromDisk) view.load(csv, 'port.csv');
            else drop(view, csv, 'port.csv');
            await finish(view);
            ok(view.input.value === csv && view.name.textContent === 'port.csv', 'selection');
            const { saved } = await view.save('port_table.html');
            compare(saved, ['Street','Number','Bay','060']);
        }
        return;
    }
    const { id, mode } = item;
    const { get, doc, win, frame, load, type, input, save, click, name } = ui;
    const preview = get('htPreview');
    const blocked = () => get('htCopy').disabled && get('htDownload').disabled;
    if (id === 'spacing') {
        type('Room  ID,Room ID\nNorth  Hall,South');
        await finish(ui);
        const check = root => {
            const values = Array.from(root.querySelectorAll('th,td'), cell => {
                ok(cell.getBoundingClientRect().height > 0, 'preview');
                return cell.innerText;
            });
            ok(JSON.stringify(values) === JSON.stringify(['Room  ID','Room ID','North  Hall','South']), 'preview');
        };
        check(preview);
        const { markup } = await save();
        const sheet = doc.createElement('iframe');
        sheet.sandbox = 'allow-same-origin';
        sheet.srcdoc = markup;
        doc.body.append(sheet);
        try {
            await until(() => sheet.contentDocument?.querySelector('tbody td'), 'preview');
            check(sheet.contentDocument);
        } finally {
            sheet.remove();
        }
        return;
    }
    if (id.startsWith('lead-')) {
        if (id==='lead-locale') await change(ui,'es');
        if (item.pause===undefined) set(ui,'htSeparator','comma');
        if (id==='lead-sample') {
            click('htExample');
            await finish(ui);
            ok(get('htSeparator').value==='comma' && grid(preview).includes('03'),'selection');
        }
        if(id!=='lead-choice')load(sample,'shades.tsv');
        await until(()=>name.textContent==='shades.tsv','labels');
        await finish(ui);
        compare((await save('shades_table.html')).saved);
        ok(get('htSeparator').value==='comma','selection');
        type('');
        ok(get('htSeparator').value==='comma' && !name.textContent,'selection');
        type(sample);
        await finish(ui);
        compare((await save()).saved);
        click('htClear');
        ok(get('htSeparator').value==='auto' && blocked(),'reset');
        return;
    }
    if (mode) return combinations(ui, mode);
    if (id === 'tour' || id === 'focus') {
        click('htExample');
        await finish(ui);
        const { saved } = await save();
        ok(saved.querySelectorAll('tr').length === 5 && grid(saved).includes('03'), 'preview');
        ok(get('htExample').hidden && doc.activeElement === get('htClear'), 'controls');
        if (id === 'tour') return;
        await picture(ui);
        const code = doc.querySelector('#htCode .cm-content');
        code.focus();
        ok(doc.activeElement === code && code.getAttribute('contenteditable') !== 'true', 'selection');
        get('htHeader').focus();
        ok(doc.activeElement === get('htHeader'), 'selection');
        click('htHeader');
        ok(!get('htHeader').checked && !(await save()).saved.querySelector('th'), 'controls');
        return;
    }
    const samples = {
        'angle-brackets':['Tag,Item\n<mark>Sky</mark>,=13+4',['Tag','Item','<mark>Sky</mark>','=13+4']],
        'scripts-and-symbols':['港,码\nكوب,🍎\n伊勢,é',['港','码','كوب','🍎','伊勢','é']],
        'two-lines':['Notes,Address\n"Top\nBottom","Home, NY"',['Notes','Address','Top\nBottom','Home, NY']],
        'prices':['Product\tQty\nPaper\t4,500',['Product','Qty','Paper','4,500']],
        'sparse':['Red,Orange,Blue\n,3,\n,,5',['Red','Orange','Blue','','3','','','','5']],
        'windows':['City,Zone\r\nKyoto,04\r\n',['City','Zone','Kyoto','04']]
    }[id];
    if (samples) {
        type(samples[0]);
        await finish(ui);
        const { saved } = await save();
        ok(!saved.querySelector('mark'));
        for (const root of [saved,preview]) compare(root, samples[1]);
        return;
    }
    if (id === 'big-snippet') {
        type('Bird,Tree\n' + 'Owl,Pine\n'.repeat(1301));
        await finish(ui);
        click('htCodeBtn');
        const raw = get('htFallback');
        ok(!raw.hidden && raw.value.includes('</table>') && raw.value.split('Owl').length === 1302);
        type(sample);
        await finish(ui);
        await until(() => raw.hidden && doc.querySelector('#htCode .cm-content'));
        return compare((await save()).saved);
    }
    if (id === 'small-window') {
        frame.width = 320;
        type(Array.from({ length: 11 }, (_, n) => 'Column ' + n).join(',') + '\n5,4,3,2,1,0,6,7,8,9,10');
        await finish(ui);
        const strip = preview.firstElementChild;
        await until(() => strip.scrollWidth > strip.clientWidth, 'overflow');
        strip.scrollLeft = 100;
        await until(() => strip.scrollLeft > 0, 'events');
        ok(doc.documentElement.scrollWidth <= doc.documentElement.clientWidth + 1, 'overflow');
        click('htColumn');
        return ok((await save()).saved.querySelector('th[scope=row]')?.textContent === '5');
    }
    const uncertain = 'A, B\tC, D\nE, F\tG, H';
    if (id === 'unclear' || id === 'by-extension') {
        if (id === 'unclear') {
            type(uncertain);
            set(ui,'htCaption','Letters');
            await until(() => !get('htError').hidden);
            ok(blocked());
            set(ui,'htSeparator','tab');
        } else load(uncertain,'alpha.tsv');
        await finish(ui);
        ok(input.value === uncertain && get('htSeparator').value === 'tab');
        const { saved } = await save(id === 'unclear' ? 'table.html' : 'alpha_table.html');
        if (id === 'unclear') ok(saved.querySelector('caption')?.textContent === 'Letters');
        return compare(saved,['A, B','C, D','E, F','G, H']);
    }
    if (['side-headings','switch','rotation','recover','alter','multi-dot','replace','erase-paste'].includes(id)) {
        load(sample,'ink.card.CSV');
        await finish(ui);
        if (id === 'recover') {
            for (const [bad,key] of [[new Uint8Array([190,190]),'characters'],['Name,Count\n1','width'],['','empty']]) {
                load(bad,'unknown.csv');
                const text = get('htMessage-'+key).textContent.replace('{row}', '2');
                await until(() => get('htError').textContent === text, 'recovery');
                ok(input.value === sample && name.textContent === 'ink.card.CSV');
                compare((await save('ink.card_table.html')).saved);
            }
            return;
        }
        if (id === 'replace' || id === 'erase-paste') {
            const body = 'Year\tTeam\n2018\tJays';
            const file = id === 'replace';
            if (file) {
                load(body, 'jays.tsv');
                await until(() => name.textContent === 'jays.tsv');
            } else {
                type('');
                type(body);
                ok(name.hidden);
            }
            await finish(ui);
            return compare((await save(file ? 'jays_table.html' : 'table.html')).saved,['Year','Team','2018','Jays']);
        }
        if (id === 'alter') {
            type(sample.replace('Lilac','Blue'));
            await finish(ui);
            return compare((await save('ink.card_table.html')).saved, cells.map(x => x === 'Lilac' ? 'Blue' : x));
        }
        if (id === 'multi-dot') {
            compare((await save('ink.card_table.html')).saved);
            for (const [source, stem] of [
                ['🍇'.repeat(62), '🍇'.repeat(56) + '_table'],
                ['map\u202eleft', 'map_left_table'],
                ['LPT4', 'table']
            ]) {
                const next = source + '.csv';
                load('Fruit,Bags\nPear,003', next);
                await until(() => name.textContent === next, 'selection');
                await finish(ui);
                compare((await save(stem + '.html')).saved, ['Fruit','Bags','Pear','003']);
            }
            return;
        }
        set(ui, 'htCaption', 'Dye');
        await finish(ui);
        await picture(ui);
        const before = preview.innerHTML;
        if (id === 'side-headings') click('htColumn');
        if (id === 'switch') for (const locale of ['es','ar']) await change(ui, locale);
        if (id === 'rotation') await sizes(ui);
        ok(input.value === sample && name.textContent === 'ink.card.CSV' && !get('htCode').hidden);
        ok(get('htCaption').value === 'Dye');
        const { saved } = await save('ink.card_table.html');
        if (id === 'side-headings') ok(saved.querySelectorAll('th[scope=row]').length === 2);
        else ok(before === preview.innerHTML);
        ok(saved.querySelector('caption').textContent === 'Dye');
        return compare(saved);
    }
    type(sample);
    await finish(ui);
    const fault = {
        jagged: ['width', () => 'One,Two,Three\n1,2'],
        unfinished: ['quotes', () => 'One,Two\n"item,value'],
        tall: ['rows', () => 'Rose\n'.repeat(2001)],
        oversize: ['bytes', () => '雨'.repeat(174763)],
        long: ['columns', () => Array(129).fill('Indigo').join(',')],
        many: ['cells', () => '1,2,3,4,5,6,7,8\n'.repeat(1251)]
    }[id];
    if (fault) {
        type(fault[1]());
        const text = get('htMessage-'+fault[0]).textContent.replace('{row}', '2');
        await until(() => get('htError').textContent === text, 'recovery');
        ok(blocked() && !preview.querySelector('table'), 'controls');
        type(sample);
        await finish(ui);
        return compare((await save()).saved);
    }
    if (id === 'open-saved') {
        set(ui, 'htCaption', 'Paint box');
        await finish(ui);
        const { markup } = await save();
        const viewer = await visit(frame, undefined, true);
        viewer.load(markup, 'sample.html');
        const pane = viewer.get('htmlPreview');
        await until(() => pane.srcdoc.includes('Paint box'), 'preview');
        const content = new DOMParser().parseFromString(pane.srcdoc,'text/html');
        ok(content.querySelector('caption')?.textContent === 'Paint box');
        return compare(content);
    }
    if (id === 'discard' || id === 'after-discard') {
        if (id === 'after-discard') {
            set(ui, 'htCaption', 'Remove this');
            await finish(ui);
        }
        click('htClear');
        ok(blocked() && doc.activeElement === input && !input.value && !get('htCaption').value);
        ok(!preview.querySelector('table'));
        if (id === 'after-discard') {
            click('htExample');
            await finish(ui);
            ok(!(await save()).markup.includes('Remove this'));
        }
        return;
    }
    if (id === 'no-permission' || id === 'late-write') {
        let finishWrite;
        Object.defineProperty(win.navigator,'clipboard',{ configurable:true, value:{
            writeText: () => id === 'no-permission' ? Promise.reject(new Error('denied'))
                : new Promise(done => { finishWrite = done; })
        } });
        doc.execCommand = () => false;
        click('htCopy');
        if (id === 'late-write') {
            await until(() => finishWrite, 'copy');
            type('Make\nCedar');
            finishWrite();
            await finish(ui);
            ok(!get('htCopy').classList.contains('is-copied'), 'copy');
            return compare((await save()).saved,['Make','Cedar']);
        }
        await until(() => doc.querySelector('.ht-exports .tool-error')?.getBoundingClientRect().height > 0, 'copy');
        await picture(ui);
        return compare((await save()).saved);
    }
    if (id === 'message-order') {
        set(ui, 'htCaption', 'Color book');
        drop(ui, 'ignore','note.txt');
        await finish(ui);
        ok(get('htError').textContent === get('htMessage-file').textContent, 'recovery');
        const { saved } = await save();
        ok(saved.querySelector('caption').textContent === 'Color book');
        return compare(saved);
    }
    ok(id.startsWith('drop-'), 'initial');
    const sep = id === 'drop-tab' ? '\t' : ',';
    const paper = drop(ui, ['Type','Color'].join(sep)+'\n'+['Silk','Cream'].join(sep),
        'yarn.csv', id === 'drop-away' ? doc.body : input);
    if (id === 'drop-write') type('Book\nForest');
    if (id === 'drop-rows') click('htColumn');
    if (id === 'drop-title') set(ui,'htCaption','Fibers');
    if (id === 'drop-tab') set(ui,'htSeparator','tab');
    if (id === 'drop-discard') click('htClear');
    await paper.arrayBuffer();
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    if (id === 'drop-discard') return ok(!input.value && blocked() && name.hidden);
    await finish(ui);
    if (id === 'drop-away') return compare((await save()).saved);
    if (id === 'drop-write') return compare((await save()).saved,['Book','Forest']);
    await until(() => name.textContent === 'yarn.csv', 'selection');
    const { saved } = await save('yarn_table.html');
    compare(saved, ['Type','Color','Silk','Cream']);
    if (id === 'drop-rows') ok(saved.querySelector('th[scope=row]').textContent === 'Silk');
    if (id === 'drop-title') ok(saved.querySelector('caption').textContent === 'Fibers');
    if (id === 'drop-tab') ok(get('htSeparator').value === 'tab');
}
