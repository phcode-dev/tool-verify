import { assert, open, withDelay } from './controls.js';
import { run } from './journeys.js';

export async function first(frame, item) {
    const ui = await open(frame, early => withDelay(item.delay, () => {
        const buttons = early.doc.querySelectorAll('#clearBtn, [data-target^=hash]');
        assert(buttons.length === 5 && [...buttons].every(node => node.disabled), 'controls');
        if (item.id === 'paste') early.write('hashInput','Açaí 🎧');
    }));
    if (item.id === 'paste') assert(ui.get('hashInput').value === 'Açaí 🎧', 'initial');
    await run(ui,'Açaí 🎧',3);
}
