import { assert, open, until, withDelay } from './controls.js';

export async function first(frame, item) {
    const query = 'select 570 as share from garden;';
    const partial = item.id === 'during-mount' || item.id === 'typing-without-color';
    const ui = await open(frame, async early => {
        const { get, write, click } = early;
        if (!partial) await withDelay(item.delay, () => {
            for (const id of ['sqlClearBtn','sqlFormatBtn','sqlExampleBtn','sqlCopyBtn','sqlDownloadBtn']) {
                assert(get(id).disabled,'controls');
            }
            if (item.id !== 'before') write('sqlInput',query);
            if (item.id === 'discard-early') write('sqlInput','');
        });
        // The editor is requested on every visit, including startup checks.
        // Observe and release that visit's request before starting the next.
        await withDelay(3 + item.delay, async () => {
            if (!partial) return;
            await until(() => !get('sqlFormatBtn').disabled && early.lang('de'));
            assert(!get('sqlInput').hidden,'initial');
            get('sqlInput').focus();
            write('sqlInput',query);
            if (item.id === 'during-mount') await early.change('de');
            click('sqlFormatBtn');
            assert(get('sqlOutput').value.includes('570') && !get('sqlCopyBtn').disabled, 'recovery');
            get('sqlInput').blur();
        });
    }, 'en', item.id === 'during-mount' ? 'de' : 'en');
    if (item.id === 'discard-early') {
        assert(!ui.get('sqlInput').value && !ui.get('sqlOutput').value && ui.get('sqlDownloadBtn').disabled, 'reset');
    } else if (item.id !== 'before') {
        assert(ui.get('sqlInput').value === query,'initial');
        ui.click('sqlFormatBtn');
        assert(ui.get('sqlOutput').value.includes('570'), 'sync');
    }
    await until(() => ui.find('#sqlInputEditor .cm-content'), 'initial');
}
