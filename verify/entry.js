import { controls, example, expect, tick, until } from './controls.js';
import { ready } from './locales.js';

async function waitForRequest(slot) {
    const end = Date.now() + 9000;
    while (Date.now() < end) {
        const response = await fetch('/waiting/' + slot);
        if (response.status === 204) return;
        expect(response.status === 409, 'initial');
        await new Promise(resolve => setTimeout(resolve, 20));
    }
    throw Error('initial');
}

function tryActions(ui) {
    expect(ui.button.matches(':disabled') && ui.restore.matches(':disabled'), 'controls');
    const before = Object.values(ui.inputs).map(node => node.value);
    ui.button.click();
    ui.restore.click();
    expect(!ui.writes.length && Object.values(ui.inputs).every((node, index) => node.value === before[index]), 'controls');
}

async function submit(ui) {
    const form = ui.inputs.gap.form;
    let count = 0;
    let submitted;
    form.addEventListener('submit', event => {
        count++;
        submitted = event;
    });
    const before = ui.win.location.href;
    ui.inputs.gap.focus({ preventScroll: true });
    form.requestSubmit();
    await tick();
    expect(count === 1 && submitted.defaultPrevented && ui.frame.contentDocument === ui.doc &&
        ui.win.location.href === before, 'navigation');
}

export async function start(frame, page, test) {
    localStorage.removeItem('phcode-language');
    frame.style.width = '390px';
    const previous = frame.contentDocument;
    frame.src = page.path;
    await waitForRequest(test.slot);

    let ui;
    const layout = { direction: 'column', wrap: 'nowrap', justify: 'flex-end', align: 'stretch', width: '220' };
    try {
        await until(() => frame.contentDocument !== previous &&
            frame.contentDocument?.readyState === 'interactive', 'initial');
        ui = controls(frame);
        expect(ui.win.location.pathname === page.path, 'navigation');
        if (test.submit) tryActions(ui);
        for (const [name, value] of test.edits) ui.edit(name, value);
        ui.update(layout);
        if (test.submit) {
            tryActions(ui);
            await submit(ui);
            tryActions(ui);
        }
        expect((await fetch('/waiting/' + test.slot)).status === 204, 'initial');
    } finally {
        // Release the response even when an early assertion fails. Later
        // visits have their own slot and must observe their own pending load.
        const done = new Promise(resolve => frame.addEventListener('load', resolve, { once: true }));
        expect((await fetch('/resume/' + test.slot)).status === 204, 'initial');
        await done;
    }

    expect(ui.doc === frame.contentDocument && ui.win.location.pathname === page.path, 'navigation');
    await ready(ui, page);
    const edited = { ...layout, gap: test.edits.at(-1)[1] };
    expect(!ui.status.textContent && !ui.writes.length, 'initial');
    await ui.copy(edited);
    if (test.submit) {
        await submit(ui);
        ui.verify(edited);
        ui.reset();
        await ui.copy(example);
    }
}
