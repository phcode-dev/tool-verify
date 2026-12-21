import { assert, open, until, withDelay } from './controls.js';

export async function first(frame,item) {
    const part = 'eyJ0eXA';
    const ui = await open(frame, early => withDelay(item.delay, async () => {
        for (const id of ['clearBtn','sampleChip','tabDecode','tabEncode','copyPayloadBtn']) {
            assert(early.get(id).disabled,'controls');
        }
        if (item.id !== 'before') early.write('jwtInput',part);
    }));
    if (item.id !== 'before') {
        assert(ui.get('jwtInput').value === part, 'initial');
        if (item.id === 'editing-locale') {
            await ui.change('de');
            assert(ui.get('jwtInput').value === part, 'active-language');
        }
    }
    ui.click('sampleChip');
    await until(() => ui.get('jwtPayload').value && ui.get('jwtHeader').value, 'recovery');
}
