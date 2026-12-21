export function requireThat(value, reason = 'sync') {
    if (!value) throw Error(reason);
}
export async function until(condition, reason = 'action-timeout') {
    const deadline = Date.now() + 15800;
    while (!await condition()) {
        requireThat(Date.now() < deadline, reason);
        await new Promise(resolve => setTimeout(resolve, 32));
    }
}
export function uiFor(frame) {
    const doc = frame.contentDocument;
    const win = doc.defaultView;
    const get = id => doc.getElementById(id);
    const input = get('hvInput') || get('htmlInput');
    const picker = get('hvFile') || get('htmlFileInput');
    const name = get('hvName') || get('sourceFilename');
    function click(id) {
        const target = get(id);
        requireThat(target && !target.disabled, 'controls');
        target.click();
    }
    function data(body, fileName = 'blue.html') {
        const transfer = new win.DataTransfer();
        transfer.items.add(new win.File([body], fileName, { type: 'text/html' }));
        return transfer;
    }
    function load(body, fileName) {
        picker.files = data(body, fileName).files;
        picker.dispatchEvent(new win.Event('change', { bubbles: true }));
    }
    function type(body) {
        requireThat(!input.disabled && !input.readOnly && !input.hidden, 'controls');
        input.value = body;
        input.dispatchEvent(new win.Event('input', { bubbles: true }));
    }
    function paste(text) {
        const editor = doc.querySelector('.cm-content');
        requireThat(editor, 'controls');
        editor.focus();
        const transfer = new win.DataTransfer();
        transfer.setData('text/plain', text);
        const event = new win.ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: transfer });
        // Some engines make a new data store for a synthetic clipboard event.
        if (!event.clipboardData?.getData('text/plain')) event.clipboardData?.setData('text/plain', text);
        requireThat(event.clipboardData?.getData('text/plain') === text, 'events');
        requireThat(!editor.dispatchEvent(event), 'events');
    }
    // Keep downloads in memory and capture the bytes linked by the generated anchor.
    async function download(id, expectedName, contents) {
        const urls = new Map();
        const create = win.URL.createObjectURL, link = win.HTMLAnchorElement.prototype;
        const previous = link.click;
        let result;
        win.URL.createObjectURL = blob => {
            const key = create.call(win.URL, blob);
            urls.set(key, blob);
            return key;
        };
        link.click = function () {
            if (this.download) result = { bytes: urls.get(this.href), name: this.download };
        };
        try { click(id); }
        finally {
            link.click = previous;
            win.URL.createObjectURL = create;
        }
        requireThat(result?.name === expectedName, 'labels');
        requireThat(result.bytes && await result.bytes.text() === contents);
    }
    return { frame, doc, win, get, input, picker, name, click, data, load, type, paste, download };
}
