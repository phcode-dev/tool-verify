import { pages } from './plan.js';
import { until, requireThat as ok } from './controls.js';

const DRAFT = 'phcode.htmlEditor.draft.v1';
const RUNNING = 'phcode.htmlEditor.running';

export async function visit(frame, item, keep = false) {
    // Unload before clearing a previous draft. The editor saves again on pagehide.
    await new Promise(resolve => {
        frame.onload = resolve;
        frame.src = 'about:blank';
    });
    frame.onload = null;
    localStorage.removeItem('phcode-language');
    localStorage.setItem('ab_htmleditor_handoff_v1','edit');
    if (!keep) localStorage.removeItem(DRAFT);
    sessionStorage.removeItem(RUNNING);
    const interrupted = item.id === 'unfinished-run';
    if (interrupted) sessionStorage.setItem(RUNNING,'1');
    const phone = ['small-panels','result-page','pocket-width','scroll-result','live-button','keep-width','download-fit'];
    frame.width = phone.includes(item.id) ? 390 : 1280;
    frame.height = item.id === 'suggest' ? 720 : 844;
    if (item.id === 'temporary-note') {
        const project = title => JSON.stringify({v:1, files:{
            'index.html':'<h1>'+title+'</h1>', 'style.css':'h1{font-size:2em}', 'script.js':''
        }});
        localStorage.setItem(DRAFT,project('Normal project'));
        sessionStorage.setItem('phcode.htmlEditor.example.v1',project('Temporary banner'));
        frame.src = pages[0].path+'#example';
    } else frame.src = pages[0].path;
    await until(() => frame.contentDocument?.getElementById('htmlEditorStatus') &&
        frame.contentDocument.querySelector('#htmlEditorEditorHost .cm-content'), 'initial');
    const doc = frame.contentDocument;
    const win = doc.defaultView;
    const get = key => doc.getElementById('htmlEditor'+key);
    const click = key => {
        const el = get(key);
        ok(el && !el.disabled, 'controls');
        el.click();
    };
    const phase = state => until(() => get('Status').dataset.state === state, 'preview');
    const pane = () => doc.querySelector('.html-editor-preview-frame.is-visible');
    const input = () => get('EditorHost').querySelector('.cm-content');
    const read = () => [...input().querySelectorAll('.cm-line')].map(line => line.textContent).join('\n');
    const logs = () => get('ConsoleList').textContent;
    const tab = key => { if (get(key+'Tab').getClientRects().length) click(key+'Tab'); };
    const pulse = key => {
        const mac = /Mac|iPhone|iPad/.test(win.navigator.platform);
        const code = key === ' ' ? 'Space' : 'Key' + key.toUpperCase();
        input().dispatchEvent(new win.KeyboardEvent('keydown',{
            key, code, metaKey:mac, ctrlKey:!mac, bubbles:true, cancelable:true, keyCode:key.toUpperCase().charCodeAt(0)
        }));
    };
    function paste(part, text, append = false) {
        tab('Code');
        click(({page:'Html',theme:'Css',code:'Js'})[part]+'Tab');
        const target = input();
        target.focus();
        if (!append) pulse('a');
        const data = new win.DataTransfer();
        data.setData('text/plain',text);
        const event = new win.ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:data});
        if (!event.clipboardData?.getData('text/plain')) event.clipboardData?.setData('text/plain',text);
        ok(event.clipboardData?.getData('text/plain') === text && !target.dispatchEvent(event), 'events');
    }
    function edit(part,text,append=false) {
        paste(part,text,append);
        if (!append) ok(read() === text,'selection');
    }
    const resizing = width => {
        get('Viewport').value = String(width);
        get('Viewport').dispatchEvent(new win.Event('change', { bubbles:true }));
    };
    await phase(interrupted ? 'paused' : 'success');
    if (!interrupted) await until(pane,'preview');
    ok(doc.documentElement.lang === 'en' && doc.querySelector('[rel=canonical]').href === 'https://phcode.dev'+pages[0].path, 'page-language');
    return { get,click,phase,pane,input,read,logs,tab,pulse,edit,paste,resizing,frame,doc,win };
}
