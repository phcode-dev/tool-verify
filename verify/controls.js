export function good(value, why = 'sync') {
    if (!value) throw Error(why);
}
export async function until(test, why = 'initial') {
    const end = Date.now() + 14500;
    while (!test()) {
        good(Date.now() < end, why);
        await new Promise(resolve => setTimeout(resolve, 32));
    }
}
export function at(frame) {
    const doc = frame.contentDocument;
    const win = doc.defaultView;
    const get = key => doc.getElementById('gradient' + key);
    const row = id => get('Rows').querySelector('[data-id="'+id+'"]');
    const input = (id, field) => row(id).querySelector('[data-field="'+field+'"]');
    const enter = (node, value) => {
        good(!node.matches(':disabled'), 'controls');
        node.focus();
        node.value = String(value);
        node.dispatchEvent(new win.Event(node.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
    };
    const press = key => {
        const button = typeof key === 'string' ? get(key) : key;
        good(!button.matches(':disabled'), 'controls');
        button.click();
    };
    const out = () => get('Code').textContent;
    return { doc,win,frame,get,input,enter,press,out };
}
