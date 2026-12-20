import { open, assert, withDelay } from './controls.js';
import { instant } from './journeys.js';

export async function first(frame,item) {
    const day = '2024-06-19T14:52';
    const stamp = '1561000012';
    const ui = await open(frame, early => withDelay(item.delay, () => {
        for (const button of early.doc.querySelectorAll('main button[id], #offsetDirection button')) {
            assert(button.disabled,'controls');
        }
        for (const name of item.id.split('-')) {
            if (name === 'calendar') early.write('dateInput',day);
            if (name === 'number') early.write('timestampInput',stamp);
        }
        if (item.id === 'discard-calendar') early.write('dateInput','');
    }));
    if (item.id.includes('then')) {
        assert(ui.get('timestampInput').value === stamp && ui.get('dateInput').value === day,'initial');
        ui.click('dateToTsBtn');
        assert(ui.get('resultMilliseconds').textContent === String(new ui.win.Date(day).getTime()), 'sync');
    }
    if (item.id === 'discard-calendar') assert(ui.get('dateInput').value === '', 'initial');
    instant(ui,0,'1970-01-01T00:00:00.000Z');
}
