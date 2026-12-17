import { expect, pause } from './controls.js';
import { help, layout } from './locales.js';

async function start(ui) {
    const events = [];
    ui.win.gtag = (...args) => events.push(args);
    await ui.copy('1.5rem');
    ui.edit('rem', '2.125');
    ui.check('34px');
    ui.edit('root', '18');
    await ui.copy('38.25px');
    ui.rows.find(button => button.dataset.px === '12').click();
    ui.check('0.666667rem');
    ui.reset();
    expect(events.length === 2 && ['tool_engaged', 'tool_success'].every((name, index) => {
        const [verb, event, data] = events[index];
        return events[index].length === 3 && verb === 'event' && event === name &&
            Object.keys(data).length === 2 && data.tool_id === 'px_to_rem' && data.action === 'copy_value';
    }), 'events');
    for (const node of ui.doc.querySelectorAll('#pxRemWorkbench :is(input,output,.scale-rem,#calculation)')) {
        expect(node.closest('[data-clarity-mask="true"]'), 'controls');
    }
    const frame = ui.win.frameElement;
    const loaded = new Promise(resolve => frame.addEventListener('load', resolve, { once: true }));
    ui.edit('px', '281.875');
    ui.win.location.reload();
    await loaded;
    const fresh = frame.contentDocument;
    expect(fresh.getElementById('pxValue').value === '24' &&
        fresh.getElementById('cssValue').textContent === '1.5rem', 'reset');
}

function direction(ui) {
    ui.edit('px', '13');
    for (const [root, css] of [['3','4.333333rem'], ['7','1.857143rem'], ['4','3.25rem']]) {
        ui.edit('root', root);
        ui.check(css);
        expect(ui.field('px').value === '13', 'sync');
    }
    ui.edit('rem', '1.857143');
    for (const [root, css] of [['7','13.000001px'], ['0.01','0.018571px'], ['1000','1857.143px']]) {
        ui.edit('root', root);
        ui.check(css);
        expect(ui.field('rem').value === '1.857143', 'sync');
    }
    ui.rows[0].click();
    ui.edit('root', '12');
    ui.check('4rem');
    ui.reset();
}

function chart(ui) {
    const pixels = [48, 32, 24, 20, 18, 16, 14, 12];
    expect(ui.rows.length === pixels.length, 'controls');
    for (const base of [16, 25]) {
        ui.edit('root', String(base));
        for (const [i, row] of ui.rows.entries()) {
            const px = pixels[i];
            const css = px / base + 'rem';
            const sample = row.querySelector('.scale-sample');
            expect(row.dataset.px === String(px) && row.querySelector('.scale-rem').textContent === css &&
                ui.win.getComputedStyle(sample).fontSize === px + 'px', 'preview');
            row.click();
            ui.check(css);
            expect(ui.field('px').value === String(px) && ui.field('root').value === String(base) &&
                ui.rows.every(item => item.getAttribute('aria-pressed') === String(item === row)), 'controls');
        }
    }
}

function comma(ui) {
    ui.edit('root', ' 14,5 pX ');
    ui.edit('px', ' +7,25PX ');
    ui.check('0.5rem');
    ui.edit('rem', '-,5 ReM');
    ui.check('-7.25px');
    ui.edit('root', '1,25');
    ui.check('-0.625px');
    ui.edit('px', '0,10');
    ui.check('0.08rem');
}

async function keypads(ui) {
    for (const [unit, text, root, expected] of [
        ['rem', '۱٫۲۵', '۱۶', '20px'], ['px', '−٣٦٫٥', '٢٠', '-1.825rem'],
        ['rem', '२.५', '१८', '45px'], ['px', '൧൦.൫', '൧൨', '0.875rem'],
        ['rem', '－１，５', '＋１２', '-18px'], ['px', '２４．５', '１４', '1.75rem']
    ]) {
        ui.edit('root', root);
        ui.edit(unit, text);
        await ui.copy(expected);
        expect(ui.field(unit).value === text && ui.field('root').value === root, 'sync');
    }
    for (const wrong of ['١٬٢٠٠', '۲٫۵٫۰', '2,000.5']) {
        ui.edit('px', wrong);
        ui.invalid('px', 'rem', ui.get('sizeError').textContent);
    }
    ui.edit('px', '۲۱');
    await ui.copy('1.5rem');
}

function halves(ui) {
    for (const sign of ['', '-']) {
        ui.edit('root', '16');
        ui.edit('px', sign + '0.375');
        ui.check(sign + '0.023438rem');
        ui.edit('px', sign + '0.000008');
        ui.check(sign + '0.000001rem');
        ui.edit('px', sign + '0.000007');
        ui.invalid('px', 'rem', ui.get('precisionError').textContent);
        ui.edit('px', sign + '0.000009');
        ui.check(sign + '0.000001rem');
        ui.edit('rem', sign + '0.000001');
        ui.edit('root', '0.5');
        ui.check(sign + '0.000001px');
        ui.edit('root', '0.49');
        ui.invalid('rem', 'px', ui.get('precisionError').textContent);
        ui.edit('root', '0.51');
        ui.check(sign + '0.000001px');
    }
    ui.edit('rem', '-0.000000');
    ui.check('0px');
}

function length(ui) {
    ui.edit('root', '8');
    for (const from of ['px', 'rem']) {
        const pixels = from === 'px';
        const target = pixels ? 'rem' : 'px';
        for (const sign of ['-', '']) {
            ui.edit(from, sign + '1000000.000001');
            ui.invalid(from, target, ui.get('sizeError').textContent);
            ui.edit(from, sign + '1000000');
            ui.check(sign + (pixels ? '125000rem' : '8000000px'));
            ui.edit(from, sign + '999999.999999');
            ui.check(sign + (pixels ? '125000rem' : '7999999.999992px'));
        }
        ui.edit(from, '2.125');
        ui.check(pixels ? '0.265625rem' : '17px');
    }
}

function base(ui) {
    for (const text of ['', '0', '-2', '0.009', '12.345', '1000.01', '12rem']) {
        ui.edit('root', text);
        ui.invalid('root', 'rem', ui.get('rootError').textContent);
    }
    ui.edit('px', '40');
    for (const [root, css] of [['0.01','4000rem'], ['0.02','2000rem'], ['999.99','0.04rem'], ['1000','0.04rem']]) {
        ui.edit('root', root);
        ui.check(css);
    }
    ui.reset();
}

async function repair(ui) {
    for (const text of ['', 'px', '0x14', '3.1.4', '--9', '+', '4em', '2rem', '2e2', '0.1234567', '2 000']) {
        ui.edit('px', text);
        ui.invalid('px', 'rem', ui.get('sizeError').textContent);
    }
    ui.edit('px', '64px');
    await ui.copy('4rem');
    ui.edit('rem', '64px');
    ui.invalid('rem', 'px', ui.get('sizeError').textContent);
    ui.edit('rem', '0.75');
    ui.check('12px');
    ui.edit('root', '0');
    ui.invalid('root', 'px', ui.get('rootError').textContent);
    ui.edit('root', '12');
    await ui.copy('9px');
}

async function fallback(ui, deny) {
    await ui.copy('1.5rem');
    ui.edit('px', '28');
    const text = '1.75rem';
    ui.check(text);
    const attempts = [];
    ui.clipboard(deny ? value => { attempts.push(value); return Promise.reject(Error('denied')); } : null);
    const verify = ui.intercept(!deny);
    ui.copyButton.focus({ preventScroll: true });
    ui.copyButton.click();
    await pause(0);
    verify(text);
    expect(ui.doc.activeElement === ui.copyButton, 'recovery');
    if (deny) {
        expect(attempts.length === 1 && attempts[0] === text && ui.win.getSelection().toString() === text &&
            ui.status() === 'Value selected. Use your device’s Copy command.', 'selection');
    } else {
        expect(ui.status() === 'Copied', 'copy');
    }
    ui.clipboard();
    ui.rows.find(row => row.dataset.px === '20').click();
    expect(!ui.status(), 'recovery');
    await ui.copy('1.25rem');
}

async function interrupt(ui) {
    await ui.copy('1.5rem');
    const neverRetried = ui.intercept(true);
    for (const denied of [false, true]) {
        let finish, payload;
        ui.edit('px', '8');
        ui.clipboard(value => new Promise((resolve, reject) => {
            payload = value;
            finish = denied ? reject : resolve;
        }));
        ui.copyButton.click();
        expect(payload === '0.5rem', 'copy');
        ui.edit('rem', '4.25');
        ui.clipboard();
        if (denied) await ui.copy('68px');
        const root = ui.field('root');
        root.focus({ preventScroll: true });
        // WebKit can select the field on focus. Preserve the user's selection exactly.
        root.setSelectionRange(0, 1);
        const selection = ui.win.getSelection().toString();
        finish();
        await pause(0);
        neverRetried();
        ui.check('68px');
        expect(ui.doc.activeElement === root && root.selectionStart === 0 && root.selectionEnd === 1 &&
            ui.win.getSelection().toString() === selection && ui.status() === (denied ? 'Copied' : ''), 'recovery');
    }
    ui.reset();
    await ui.copy('1.5rem');
}

async function focus(ui) {
    for (const unit of ['px', 'rem', 'root']) {
        const input = ui.field(unit);
        input.focus({ preventScroll: true });
        expect(input.inputMode === 'decimal' && input.labels?.[0]?.textContent.trim() &&
            ui.doc.activeElement === input, 'controls');
    }
    const sample = ui.rows.find(row => row.dataset.px === '18');
    for (const control of [sample, ui.copyButton, ui.get('resetValues')]) {
        control.focus({ preventScroll: true });
        expect(control.localName === 'button' && ui.doc.activeElement === control, 'controls');
        control.click();
        await pause(0);
        if (control === sample) ui.check('1.125rem');
        if (control === ui.copyButton) expect(ui.status() === 'Copied', 'copy');
    }
    ui.initial();
    await help(ui, { PRICING_FAQ_EXPAND_ALL: 'Expand all', PRICING_FAQ_COLLAPSE_ALL: 'Collapse all' });
}

async function widths(ui) {
    ui.edit('root', '0.01');
    ui.edit('px', '-999999.654321');
    ui.check('-99999965.4321rem');
    await layout(ui);
    ui.reset();
}

export const journeys = { start, direction, chart, comma, keypads, halves, length, base, repair,
    legacy: ui => fallback(ui, false), denied: ui => fallback(ui, true), interrupt, focus, widths };
