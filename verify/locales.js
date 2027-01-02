import { pauseFor } from './entry.js';
import { cases } from './plan.js';
import { expect, wait, keys, visible, same } from './controls.js';

async function pauseStartup(ui, slot, resource) {
    const { doc, get, choose, native, side } = ui;
    await pauseFor(resource, () => {
        expect(visible(side(0)) && visible(side(1)), 'initial');
        if (slot === 0) {
            for (const button of get('Panel').querySelectorAll('button')) expect(button.disabled, 'initial');
            native(0, 'first sentence');
        } else if (slot === 1) {
            choose(1, 'the\r\nsecond', 'two.md');
        } else {
            const i = slot - 2;
            choose(i, 'old');
            choose(1 - i, 'keep');
            same(side(i, 'File').files.length, 1);
            native(i, 'later');
            same(side(i, 'File').files.length, 0);
            same(side(1 - i, 'File').files.length, 1);
            choose(i, 'unused');
            same(side(i, 'File').files.length, 1);
            native(i, '');
            same(side(i, 'File').files.length, 0);
            same(side(1 - i, 'File').files.length, 1);
            native(i, 'latest');
        }
        expect(doc.documentElement.lang === 'en', 'page-language');
    });
}

export async function interruption(ui, id) {
    const { doc, ready, finish, get, texts, names, side, click, status, native } = ui;
    const index = cases.findIndex(item => item.id === id);
    let guide;
    // Each filename has its own queue. Resume unrelated loads immediately.
    if (index < 4) await pauseFor(index);
    else if (index < 8) await pauseStartup(ui, index - 4, index);
    // The isolated unavailable view uses the embedded English copy.
    // Exercise all nine real language loads on their canonical URLs.
    if (index >= 1 && index <= 9) await pauseFor(7 + index, () => {
        if (id !== 'guide') return;
        guide = doc.querySelector('details:not([open])');
        expect(!!guide, 'initial');
        guide.querySelector('summary').click();
        expect(guide.open);
    });
    if (index < 2) await pauseFor(17 + index, async () => {
        if (id !== 'wait') return;
        await wait(() => !get('Example').disabled);
        side(1).focus();
        native(1, 'typed during load');
        native(0, 'original');
        expect(!side(0, 'Copy').disabled);
        side(1).blur();
    });
    if (index < 4) await pauseFor(19 + index, async () => {
        if (id !== 'report-wait') return;
        await ready();
        click('Example');
        click('Next');
        same(status(), 'Change 1 of 1');
    });
    if (id === 'plain') {
        await wait(() => visible(get('Fallback')), 'recovery');
        native(0, 'left');
        native(1, 'right');
        same(status(), 'The texts differ');
        same(texts(), ['left', 'right']);
        expect(get('Next').disabled && !side(1, 'Copy').disabled);
        click('Swap');
        same(texts(), ['right', 'left']);
    } else {
        await ready();
        await wait(() => get('Summary').textContent !== 'Reading file…');
        if (id === 'buttons') same(texts(), ['first sentence', '']);
        if (id === 'choose') {
            same(texts(), ['', 'the\nsecond']);
            same(names(), ['', 'two.md']);
        }
        if (['edit-left','edit-right'].includes(id)) {
            const i = index - 6;
            same(side(i).value, 'latest');
            same(side(1 - i).value, 'keep');
            same(names()[i], '');
            same(names()[1 - i], keys[1 - i] + '.txt');
        }
        if (id === 'wait') same(texts(), ['original', 'typed during load']);
        if (id === 'privacy' || id === 'report-ready') {
            click('Example');
            click('Next');
            same(status(), 'Change 1 of 1');
        }
    }
    await finish();
    if (guide) expect(guide.open, 'translation');
}
