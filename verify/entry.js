import { controls, expect, pause, until } from './controls.js';

function blocked(ui) {
    const buttons = [ui.get('resetValues'), ui.copyButton, ...ui.rows];
    expect(ui.rows.length === 8 && buttons.every(button => button.matches(':disabled')), 'controls');
}

async function visitPage(frame, page, { slot, edits, actions, repair, css }) {
    localStorage.removeItem('phcode-language');
    frame.width = 390;
    const previous = frame.contentDocument;
    frame.src = page.path;
    const end = Date.now() + 9000;
    while (true) {
        const response = await fetch('/waiting/' + slot);
        if (response.status === 204) break;
        expect(response.status === 409 && Date.now() < end, 'initial');
        await pause(20);
    }
    let ui;
    try {
        await until(() => frame.contentDocument !== previous &&
            frame.contentDocument?.readyState === 'interactive', 'initial');
        ui = controls(frame);
        expect(ui.win.location.pathname === page.path, 'navigation');
        if (actions) blocked(ui);
        for (const [unit, text] of edits) ui.edit(unit, text);
        if (actions) blocked(ui);
    } finally {
        const loaded = new Promise(resolve => frame.addEventListener('load', resolve, { once: true }));
        expect((await fetch('/resume/' + slot)).status === 204, 'navigation');
        await loaded;
    }
    expect(frame.contentDocument === ui.doc, 'navigation');
    await until(() => ui.doc.querySelector('button.language-option[data-lang="en"]') &&
        !ui.get('resetValues').disabled, 'initial');

    const [source, value] = edits.findLast(([unit]) => unit !== 'root') || ['px', '24'];
    const root = edits.find(([unit]) => unit === 'root')?.[1] ?? '16';
    expect(ui.field(source).value === value && ui.field('root').value === root, 'sync');
    if (repair) {
        const bad = repair[0];
        const error = ui.get(bad === 'root' ? 'rootError' : 'sizeError');
        ui.invalid(bad, source === 'rem' ? 'px' : 'rem', error.textContent);
        ui.edit(...repair);
    }
    expect(!ui.status(), 'recovery');
    await ui.copy(css);
    if (actions) {
        for (const row of ui.rows) {
            row.click();
            ui.check(Number(row.dataset.px) / Number(root) + 'rem');
            expect(ui.field('px').value === row.dataset.px && row.getAttribute('aria-pressed') === 'true', 'controls');
        }
        ui.reset();
        await ui.copy('1.5rem');
    }
}

export async function entry(frame, page, visits) {
    // Visit every slot even after a failure so later navigations are independent.
    let failure;
    for (const visit of visits) {
        try { await visitPage(frame, page, visit); }
        catch (error) { failure ??= error; }
    }
    if (failure) throw failure;
}
