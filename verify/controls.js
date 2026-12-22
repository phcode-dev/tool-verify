import { pages } from './plan.js';

export function check(pass, message='sync') {
    if (!pass) throw Error(message);
}

export async function wait(test, message='action-timeout') {
    const end = performance.now() + 11000;
    while (!(await test())) {
        check(performance.now() < end, message);
        await new Promise(done => setTimeout(done, 32));
    }
}

export async function visit(frame, index=0, hold) {
    localStorage.removeItem('phcode-language');
    frame.width=320;
    frame.height=850;
    const old = frame.contentDocument;
    frame.src = pages[index].path;
    if (hold !== undefined) {
        await wait(async () => (await fetch('/waiting/'+hold)).status === 204, 'startup-timeout');
    }
    await wait(() => {
        const doc=frame.contentDocument;
        return doc && doc!==old && doc.location.pathname===pages[index].path &&
            doc.querySelector('#paletteSwatchGrid [data-color]') &&
            (hold !== undefined || (doc.readyState==='complete' && doc.querySelector('button.language-option[data-lang=es]')));
    },'load-timeout');
    const doc=frame.contentDocument;
    const by=key=>doc.getElementById('palette'+key);
    const items=()=>Array.from(by('SwatchGrid').querySelectorAll('[data-color]'));
    function set(key, value, type='change') {
        const el=by(key);
        el.value=String(value);
        el.dispatchEvent(new frame.contentWindow.Event(type,{bubbles:true}));
    }
    function format(kind) {
        doc.querySelector('input[name=paletteOutputFormat][value="'+kind+'"]').click();
    }
    const read=()=>({
        user:by('BaseInput').value, harmony:by('HarmonySelect').value, count:by('SizeSelect').value,
        data:by('Output').value, colors:items().map(x=>x.dataset.color),
        kind:doc.querySelector('input[name=paletteOutputFormat]:checked').value
    });
    async function language(lang) {
        const link=doc.querySelector('button.language-option[data-lang="'+lang+'"]');
        check(link,'language-menu');
        link.click();
        await wait(()=>doc.documentElement.lang===lang && doc===frame.contentDocument,'switch-timeout');
    }
    return {doc, items, by, read, set, format, language};
}
