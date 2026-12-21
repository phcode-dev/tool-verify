export const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
export function ensure(valid, code = 'sync') {
    if (!valid) throw Error(code);
}
export async function waitFor(predicate, code = 'action-timeout') {
    const until = performance.now() + 10500;
    while (!await predicate()) {
        ensure(performance.now() < until, code);
        await pause(24);
    }
}

export function view(frame) {
    const d = frame.contentDocument, w = d.defaultView;
    const get = id => d.getElementById(id);
    const value = id => get(id).value;
    const hit = id => {
        const el = get(id);
        ensure(el && !el.disabled && el.getClientRects().length, 'controls');
        el.click();
    };
    const event = (id, name) => get(id).dispatchEvent(new w.Event(name, { bubbles:true }));
    const set = (id, value) => {
        get(id).value = value;
        event(id, id === 'jsonIndent' ? 'change' : 'input');
    };
    const choose = (body, kind = 'choose') => {
        const picker = get('jsonFile');
        const list = new w.DataTransfer();
        if (body !== null) list.items.add(new w.File([body], 'orchard-731.json', { type:'application/json' }));
        if (kind === 'drop') {
            const drop = new w.Event('drop', { bubbles:true, cancelable:true });
            Object.defineProperty(drop, 'dataTransfer', { value:list });
            d.querySelector('#jsonInputCode .cm-content').dispatchEvent(drop);
        } else {
            const label = picker.labels[0];
            const rect = label.getBoundingClientRect();
            ensure(rect.width >= 44 && rect.height >= 44, 'bounds');
            let attempts = 0;
            const track = event => { attempts++; event.preventDefault(); };
            picker.addEventListener('click', track);
            label.click();
            picker.removeEventListener('click', track);
            ensure(attempts === 1, 'events');
            picker.files = list.files;
            event('jsonFile', 'change');
        }
    };
    const paste = async text => {
        const editor = d.querySelector('#jsonInputCode .cm-content');
        editor.focus();
        const input = new w.Event('paste', { bubbles:true, cancelable:true });
        const transfer = new w.DataTransfer();
        transfer.setData('text/plain', text);
        Object.defineProperty(input, 'clipboardData', { value:transfer });
        editor.dispatchEvent(input);
        await waitFor(() => value('jsonInput') === text, 'selection');
        editor.blur();
    };
    const done = async expected => {
        await waitFor(() => get('jsonWorkbench').getAttribute('aria-busy') === 'false' &&
            !get('jsonDownloadBtn').disabled && value('jsonOutput') === expected);
        ensure(!get('errorDisplay').getClientRects().length, 'recovery');
    };
    const search = async (term, pointer) => {
        set('jsonSearch', term);
        await waitFor(() => value('jsonPointer') === pointer, 'selection');
    };
    const language = async lang => {
        const el = d.querySelector('button.language-option[data-lang="' + lang + '"]');
        ensure(el, 'language-menu');
        el.click();
        await waitFor(() => d.documentElement.lang === lang, 'switch-timeout');
    };
    const loaded = () => get('jsonWorkbench')?.hasAttribute('aria-busy') &&
        d.querySelectorAll('.json-cm .cm-editor').length === 2 && d.querySelector('button.language-option[data-lang="es"]');
    return { frame, d, w, get, value, hit, set, event, choose, paste, done, search, language, loaded };
}

export async function convert(ui, sample) {
    const { entry, action, spacing } = sample;
    const doc = { fruits: ['red plum','lime'], total: 2, fresh:true, extra:null };
    const input = JSON.stringify(doc, null, 1);
    const output = JSON.stringify(doc, null, spacing === 'tab' ? '\t' : +spacing);
    ui.hit('clearBtn');
    ui.set('jsonIndent', spacing);
    if (entry === 'paste') await ui.paste(input);
    else {
        ui.choose(input, entry);
        await ui.done(output);
    }
    ensure(ui.value('jsonInput') === input);
    ui.hit(({ pretty:'formatBtn', check:'validateBtn', compact:'minifyBtn' })[action]);
    await ui.done(action === 'compact' ? JSON.stringify(doc) : output);
    ensure(JSON.stringify(JSON.parse(ui.value('jsonOutput'))) === JSON.stringify(doc));
    ensure(!ui.get('copyOutputBtn').disabled, 'copy');
}
