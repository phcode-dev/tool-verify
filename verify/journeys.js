import { expect, keys, pair, same, visible, wait, watchCopies, delay } from './controls.js';
import { visit } from './entry.js';
import { cases } from './plan.js';
import { interruption } from './locales.js';

async function checkPair(ui, item) {
    const values = pair(item.pattern);
    const fileNames = ['', ''];
    for (const i of item.from === 'left' ? [0, 1] : [1, 0]) {
        if ((i ? item.right : item.left) === 'file') {
            fileNames[i] = 'version-' + i + '.md';
            ui.choose(i, values[i], fileNames[i]);
        } else ui.type(i, values[i]);
        await wait(() => ui.side(i).value === values[i], 'selection');
    }
    const different = values[0] !== values[1];
    same(ui.texts(), values);
    same(ui.names(), fileNames);
    same(ui.status(), different ? '1 change' : 'The texts match');
    expect(ui.get('Previous').disabled === !different);
    if (different) {
        ui.click('Next');
        same(ui.status(), 'Change 1 of 1');
        if (visible(ui.get('TabChanges'))) expect(visible(ui.get('Mobile')));
        ui.click('Previous');
        same(ui.status(), 'Change 1 of 1');
    }
    const copies = watchCopies(ui);
    for (const i of [0, 1]) {
        ui.show(i);
        ui.click(ui.side(i, 'Copy'));
    }
    same(copies, values, 'copy');
}

function keypress(win, node, key, more = {}) {
    node.dispatchEvent(new win.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...more }));
}

async function seed(ui) {
    ui.choose(0, 'before', 'old.txt');
    ui.choose(1, 'after', 'new.txt');
    await wait(() => ui.status() === '1 change');
    same(ui.names(), ['old.txt', 'new.txt']);
    same(ui.texts(), ['before', 'after']);
}

async function race(ui, id) {
    const { win, choose, side, get, texts, type, show, names, snapshot } = ui;
    await seed(ui);
    const original = snapshot();
    let release, started = false, settled = false;
    const gate = new Promise(done => { release = done; });
    const read = win.File.prototype.arrayBuffer;
    win.File.prototype.arrayBuffer = async function() {
        if (this.name === 'later.txt') {
            started = true;
            await gate;
            settled = true;
            if (id === 'unreadable') throw new Error('read');
        }
        return read.call(this);
    };
    try {
        choose(0, 'queue', 'later.txt');
        await wait(() => started);
        expect(get('Swap').disabled && side(0, 'Copy').disabled);
        if (id === 'edit') {
            type(0, 'manual');
            await wait(() => texts()[0].includes('manual'));
        }
        if (id === 'separate') {
            choose(1, 'revised', 'other.txt');
            await wait(() => names()[1] === 'other.txt');
            same(texts()[0], 'before');
        }
        const edited = texts()[0];
        release();
        await wait(() => settled && !get('Swap').disabled);
        await delay(35);
        if (id === 'unreadable') {
            same(snapshot(), original);
            show(0);
            expect(visible(side(0, 'Error')), 'recovery');
        } else if (id === 'edit') {
            same(texts(), [edited, 'after']);
            same(names(), ['old.txt', 'new.txt']);
        } else {
            same(texts(), ['queue', 'revised']);
            same(names(), ['later.txt', 'other.txt']);
        }
    } finally {
        release();
        win.File.prototype.arrayBuffer = read;
    }
}

// Load a new page for startup, layout, language and browser API checks.
// Between consecutive comparisons use Clear and verify both editors before
// entering the next pair. Each case still checks its own result.
let previous;
const repeatable = new Set([
    'try', 'flip', 'startover', 'edit', 'retry', 'unreadable', 'separate',
    'empty', 'zero', 'literal', 'limit', 'too-big', 'history', 'wide',
    'lines', 'receive', 'newline', 'wrap'
]);

export async function run(frame, item) {
    const { id } = item;
    const small = ['small','tabs','tall','translate','jump'].includes(id);
    const ordinary = Boolean(item.pattern) || repeatable.has(id);
    let ui = ordinary && previous;
    if (ui) {
        expect(frame.contentDocument === ui.doc, 'navigation');
        if (!ui.get('Clear').disabled) ui.click('Clear');
        same(ui.texts(), ['', ''], 'reset');
        same(ui.names(), ['', ''], 'reset');
        expect(ui.get('Next').disabled && ui.get('Previous').disabled &&
            ui.get('Clear').disabled && visible(ui.get('Example')), 'reset');
        for (const i of [0, 1]) expect(ui.side(i, 'Copy').disabled &&
            ui.content(i).querySelector('.cm-placeholder') && !visible(ui.side(i, 'Error')), 'reset');
    } else {
        ui = await visit(frame, small ? 352 : 1120, id === 'plain');
    }
    previous = ordinary ? ui : null;
    const { win, doc, get, click, choose, texts, names, side, show, status, snapshot, content } = ui;
    if (cases.indexOf(item) < 10) return interruption(ui, id);
    await ui.ready();
    await ui.finish();
    if (item.pattern) return checkPair(ui, item);
    if (['edit','unreadable','separate'].includes(id)) return race(ui, id);
    if (id === 'try') {
        expect(!visible(get('Download')));
        click('Example');
        expect(texts()[0].includes('8px') && texts()[1].includes('12px'), 'preview');
        same(status(), '1 change');
        expect(visible(get('Download')));
        return;
    }
    if (id === 'tabs') {
        const tab = get('TabOriginal');
        tab.focus();
        keypress(win, tab, 'End');
        same(get('Panel').dataset.pane, 'Changes');
        expect(doc.activeElement === get('TabChanges'));
        keypress(win, get('TabChanges'), 'ArrowLeft');
        expect(doc.activeElement === get('TabRevised'));
        for (const label of ['Original','Revised','Changes']) {
            const control = get('Tab' + label), box = control.getBoundingClientRect();
            expect(box.width >= 44 && box.height >= 44 && get('Panel').contains(doc.getElementById(control.getAttribute('aria-controls'))), 'layout');
        }
        return;
    }
    if (id === 'zero' || id === 'empty') {
        choose(0, '', 'zero.txt');
        choose(1, id === 'zero' ? '' : 'one');
        await wait(() => names().every(Boolean));
        same(status(), id === 'zero' ? 'The texts match' : '1 change');
        expect(side(0,'Copy').disabled && side(1,'Copy').disabled === (id === 'zero'));
        return;
    }
    if (id === 'wide' || id === 'lines' || id === 'wrap') {
        const padding = id === 'wide' ? 'm'.repeat(13500) : 's\n'.repeat(id === 'lines' ? 3500 : 110);
        const first = id === 'wrap' ? 'top\n' : '';
        choose(0, first + padding + 'old');
        choose(1, first.toUpperCase() + padding + 'new');
        await wait(() => !get('Next').disabled);
        click('Next');
        if (id === 'wrap') {
            same(status(), 'Change 1 of 2');
            click('Previous');
            same(status(), 'Change 2 of 2');
            click('Next');
            same(status(), 'Change 1 of 2');
        } else {
            await wait(() => {
                const pane = content(1);
                if (id === 'wide') return pane.closest('.cm-scroller').scrollLeft > 0;
                const line = pane.querySelector('.cm-changedLine');
                if (!line?.textContent.includes('new')) return false;
                const area = get('Merge').getBoundingClientRect();
                const hit = line.getBoundingClientRect();
                return hit.height > 0 && hit.top >= area.top && hit.bottom <= area.bottom;
            }, 'preview');
            expect(doc.documentElement.scrollWidth <= win.innerWidth + 1, 'overflow');
        }
        return;
    }

    if (id === 'limit') {
        const source = 'ü'.repeat(32768);
        choose(0, source);
        await wait(() => side(0).value === source);
        expect(!side(0, 'Copy').disabled);
        return;
    }
    if (id === 'literal') {
        const value = '<main data-proof="absent">show as text</main>';
        choose(0, value);
        await wait(() => content(0).textContent.includes(value));
        expect(!doc.querySelector('main[data-proof]'), 'preview');
        return;
    }
    if (id === 'newline') {
        choose(0, 'a\rb\r\nc\n');
        choose(1, 'a\nb\nc\n');
        await wait(() => names().every(Boolean));
        same(texts(), ['a\nb\nc\n','a\nb\nc\n']);
        same(status(), 'The texts match');
        return;
    }
    if (id === 'local') {
        // The runner denies foreign connections. Also reject new page API calls
        // after loading the editors and before opening two local documents.
        let requests = 0;
        win.fetch = async () => { requests++; throw Error('unavailable'); };
        win.XMLHttpRequest.prototype.send = () => { requests++; throw Error('unavailable'); };
        await seed(ui);
        click('Next');
        same(status(), 'Change 1 of 1');
        same(requests, 0, 'events');
        return;
    }
    await seed(ui);
    const before = snapshot();
    if (id === 'small') {
        show(2);
        expect(visible(get('Mobile')) && !visible(get('Merge')), 'layout');
        const summary = get('Mobile').textContent;
        expect(summary.includes('before') && summary.includes('after'), 'preview');
        same(snapshot(), before);
    } else if (id === 'tall') {
        show(1);
        for (const width of [1180, 360]) {
            frame.width = width;
            await wait(() => win.innerWidth === width);
            await delay(60);
            same(snapshot(), before);
            expect(visible(content(1)), 'layout');
        }
    } else if (id === 'translate') {
        show(1);
        await ui.language();
        expect(status() !== '1 change', 'translation');
        same(snapshot(), before);
    } else if (id === 'jump') {
        get('TabOriginal').focus();
        keypress(win, get('TabOriginal'), 'ArrowRight');
        expect(doc.activeElement === get('TabRevised'));
        keypress(win, get('TabRevised'), 'End');
        expect(doc.activeElement === get('TabChanges'));
        for (const name of ['Next', 'Previous']) {
            const button = get(name);
            button.focus();
            expect(doc.activeElement === button);
            click(name);
            same(status(), 'Change 1 of 1');
            expect(visible(get('Mobile')), 'navigation');
        }
    } else if (id === 'flip') {
        click('Swap');
        same(names(), ['new.txt', 'old.txt']);
        same(texts(), ['after', 'before']);
        click('Swap');
        same(snapshot(), before);
    } else if (id === 'receive') {
        choose(1, 'added', 'drop.txt', true);
        await wait(() => names()[1] === 'drop.txt');
        same(texts(), ['before', 'added']);
        same(names(), ['old.txt', 'drop.txt']);
    } else if (id === 'startover') {
        click('Clear');
        same(names(), ['', '']);
        same(texts(), ['', '']);
        expect(visible(get('Example')) && !visible(get('Download')));
        expect(get('Previous').disabled && get('Next').disabled);
    } else if (id === 'write' || id === 'copy-backup') {
        const logs = watchCopies(ui, id === 'copy-backup');
        click(side(0, 'Copy'));
        await wait(() => logs.length === 1);
        click(side(1, 'Copy'));
        await wait(() => logs.length === 2);
        same(logs, texts(), 'copy');
    } else if (id === 'retry' || id === 'too-big') {
        choose(1, id === 'retry' ? new Uint8Array([254,255]) : 'a'.repeat(65537));
        await wait(() => visible(side(1, 'Error')));
        same(snapshot(), before);
        choose(1, 'fixed', 'valid.md');
        await wait(() => texts()[1] === 'fixed');
        expect(!visible(side(1, 'Error')), 'recovery');
    } else if (id === 'history') {
        const undo = () => {
            content(1).focus();
            const event = new win.InputEvent('beforeinput', {
                inputType: 'historyUndo', bubbles: true, cancelable: true
            });
            expect(!content(1).dispatchEvent(event), 'recovery');
        };
        ui.type(1, 'check');
        await wait(() => texts()[1].includes('check'));
        undo();
        await wait(() => texts()[1] === 'after');
        ui.type(1, 'edit');
        await wait(() => texts()[1].includes('edit'));
        choose(1, 'fresh', 'newer.md');
        await wait(() => texts()[1] === 'fresh');
        undo();
        await delay(50);
        same(texts(), ['before', 'fresh']);
        same(names(), ['old.txt', 'newer.md']);
    } else throw Error('unmapped');
}
