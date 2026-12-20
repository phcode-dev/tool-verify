import { assert, open, withDelay } from './controls.js';
import { transform } from './journeys.js';

export async function first(frame, item) {
    const ui = await open(frame, early => withDelay(item.delay, () => {
        const actions = early.doc.querySelectorAll('[data-case-mode],#copyBtn,#undoBtn,#clearBtn,#downloadBtn');
        assert(actions.length >= 14 && [...actions].every(el => el.disabled), 'controls');
        if (item.id === 'typed-name') early.write('preserveList','NeXT');
    }));
    if (item.id === 'typed-name') assert(ui.get('preserveList').value === 'NeXT', 'initial');
    transform(ui,'river stone','upper','RIVER STONE');
}
