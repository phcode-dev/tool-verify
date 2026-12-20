import { assert, copy } from './controls.js';
import { labels } from './locales.js';

export function instant(ui, number, iso) {
    const { get, write, click } = ui;
    write('timestampInput',String(number));
    click('tsToDateBtn');
    const visible = !!get('tsToDateResult').getClientRects().length;
    if (iso == null) {
        assert(!visible && get('tsToDateError').getClientRects().length && get('tsToDateError').textContent.trim(), 'recovery');
        return;
    }
    assert(visible && get('resultISO').textContent === iso);
    assert(get('resultLocal').textContent.trim() && get('resultUTC').textContent.trim(),'labels');
}
export function tryExample(ui, item) {
    instant(ui,item.sample,item.iso);
    if (item.iso == null) instant(ui,-2,'1969-12-31T23:59:58.000Z');
}
export async function retain(ui,code) {
    const iso='2025-01-01T00:00:00.123Z';
    instant(ui,1735689600123,iso);
    await labels(ui,code,'main button[id], #offsetDirection button, #offsetUnit');
    assert(ui.get('resultISO').textContent === iso && ui.get('timestampInput').value === '1735689600123', 'active-language');
    assert(ui.get('tsToDateResult').getClientRects().length, 'active-language');
    instant(ui,0,'1970-01-01T00:00:00.000Z');
}
export async function action(ui,id) {
    const { click, get, write } = ui;
    if (id === 'cutoff') {
        for (const n of [-10000000001,-10000000000,10000000000,10000000001]) {
            instant(ui,n,new Date(Math.abs(n) === 1e10 ? n*1000 : n).toISOString());
        }
    } else if (id === 'shift-origin') {
        write('offsetValue','2');
        write('offsetUnit','minutes');
        click(ui.find('#offsetDirection [data-dir="1"]'));
        for (const number of [1501000000,1503000000]) {
            write('offsetSourceInput',String(number));
            click('offsetApplyBtn');
            assert(get('offsetResultTs').textContent === String(number+120));
        }
    } else {
        instant(ui,0,'1970-01-01T00:00:00.000Z');
        await copy(ui,'copyTsResultBtn',value => value?.includes('1970-01-01T00:00:00.000Z'),true);
        assert(get('resultISO').textContent === '1970-01-01T00:00:00.000Z','copy');
    }
}
