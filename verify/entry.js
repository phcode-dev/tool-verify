// Browser operations on a loopback server. No system files or clipboard data.
import { pages } from './plan.js';
import { waitForHold } from './navigation.js';
export const delay = n => new Promise(resolve => setTimeout(resolve,n));
export function check(condition, code) {
    if (!condition) throw Error(code);
}
export async function until(predicate, code) {
    const stop = Date.now() + 18000;
    while (!predicate()) {
        check(Date.now() < stop, code);
        await delay(25);
    }
}
export async function openPage(frame, path = pages[0].path) {
    localStorage.removeItem('phcode-language');
    const previous = frame.contentDocument;
    frame.src = path;
    await until(() => frame.contentDocument !== previous && frame.contentDocument?.readyState === 'complete' &&
        frame.contentDocument.getElementById('animWorkbench')?.disabled === false, 'initial');
    await until(() => frame.contentDocument.querySelector('button.language-option[data-lang="ar"]'), 'language');
    return frame.contentDocument;
}
export async function startup(frame) {
    frame.width = 390;
    frame.height = 844;
    localStorage.clear();
    sessionStorage.clear();
    frame.src = pages[0].path;
    const page = () => frame.contentDocument;
    try {
        await until(() => page()?.readyState === 'interactive' && page().getElementById('animWorkbench'), 'initial');
        const initial = page();
        await until(() => [...initial.querySelectorAll('link[rel=stylesheet]')].every(item => item.sheet), 'layout');
        const choice = initial.querySelector('[data-effect="pulse"]');
        for (const node of [choice, initial.querySelector('#animCopy'), initial.querySelector('#animEditor')]) {
            check(node.matches(':disabled') && node.getBoundingClientRect().width > 0, 'controls');
        }
        // Map the preference to a real media change we can control inside a
        // subframe. Do not change host accessibility settings.
        const win = initial.defaultView;
        const native = win.matchMedia.bind(win);
        win.matchMedia = query => native(query === '(prefers-reduced-motion: reduce)' ? '(max-width: 340px)' : query);
        choice.click();
        check(choice.getAttribute('aria-pressed') !== 'true', 'initial');
        await delay(200);
    } finally {
        await waitForHold(0, 16000);
        check((await fetch('/resume')).ok, 'initial');
    }
    await until(() => page().getElementById('animWorkbench')?.disabled === false, 'initial');
    const pick = name => page().querySelector('[data-effect="'+name+'"]').click();
    pick('slide-up');
    check(page().getElementById('animCss').textContent.includes('@keyframes slide-up'), 'events');
    await until(() => page().querySelector('button.language-option[data-lang="ar"]'), 'language');
    pick('spin');
    check(page().getElementById('animCss').textContent.includes('@keyframes spin'), 'events');
}

export function controls(doc) {
    const win = doc.defaultView;
    const get = name => doc.getElementById('anim'+name);
    const output = () => get('Css').textContent;
    const choose = name => doc.querySelector('[data-effect="'+name+'"]').click();
    const set = (name, value) => {
        const field = get(name);
        field.value = String(value);
        field.dispatchEvent(new win.Event('input', {bubbles:true}));
    };
    const toggle = () => get('Loop').labels[0].click();
    const sample = () => get('Preview').getAnimations()[0];
    return {doc, win, get, output, choose, set, toggle, sample};
}

export async function copyTest({get,doc,win,output,choose}, id) {
    const copied = [];
    const install = handler => Object.defineProperty(win.navigator, 'clipboard', {configurable:true,
        value: handler ? {writeText:handler} : undefined});
    const collect = async text => { copied.push(text); };
    const press = () => { get('Copy').focus(); get('Copy').click(); };
    const confirm = async () => {
        press();
        await until(() => get('Status').textContent === get('Copied').textContent, 'copy');
        check(copied.at(-1) === output(), 'copy');
    };
    install(collect);
    await confirm();
    let fallback = 0;
    let selected;
    doc.execCommand = operation => {
        fallback++;
        const field = doc.activeElement;
        if (operation === 'copy' && field?.dataset.clarityMask === 'true') {
            selected = field.value.slice(field.selectionStart, field.selectionEnd);
        }
        return false;
    };
    choose('slide-up');
    if (id === 'overlap') {
        let refuse;
        install(() => new Promise((resolve,reject) => { refuse = reject; }));
        press();
        choose('zoom-in');
        install(collect);
        await confirm();
        get('Delay').focus();
        refuse(Error('denied'));
        await delay(50);
        check(!fallback && doc.activeElement === get('Delay') && copied.length === 2 &&
            get('Status').textContent === get('Copied').textContent, 'sync');
        return;
    }
    let requests = 0;
    install(id === 'missing' ? null : async text => {
        if (text === output()) requests++;
        throw Error('unavailable');
    });
    press();
    await until(() => get('Status').textContent === get('Blocked').textContent, 'recovery');
    check(requests === (id === 'missing' ? 0 : 1) && fallback === 1 && selected === output(), 'copy');
    check(win.getSelection().toString() === output() && doc.activeElement === get('Copy'), 'selection');
    check(!doc.querySelector('body > textarea[readonly]'), 'recovery');
    install(collect);
    await confirm();
    check(copied.length === 2,'copy');
}

export async function projectTest({win, get, output, choose, set, toggle}, denied) {
    const key = 'phcode.htmlEditor.draft.v1';
    const draft = JSON.stringify({v:1, files:{'index.html':'<p>Keep my saved work</p>', 'style.css':'p{color:teal}', 'script.js':''}});
    localStorage.setItem(key,draft);
    choose('spin');
    toggle();
    set('Duration',5000);
    set('Easing','linear');
    const text = output();
    if (denied) {
        let attempts = 0;
        win.open = () => { attempts++; return null; };
        get('Editor').click();
        check(attempts === 1 && !get('EditorError').hidden && get('EditorError').textContent.trim(), 'recovery');
        let closed = false;
        win.open = () => ({sessionStorage:{setItem(){throw Error('full');}}, close(){ closed = true; }});
        get('Editor').click();
        check(closed && !get('EditorError').hidden && text === output() && localStorage.getItem(key) === draft, 'recovery');
        let saved;
        Object.defineProperty(win.navigator,'clipboard',{configurable:true,value:{async writeText(value){saved=value;}}});
        get('Copy').click();
        await until(() => saved === text && get('Status').textContent === get('Copied').textContent, 'copy');
        return;
    }
    // A scripted click has no trusted popup permission. Supply a blank same-origin
    // browsing context and let the application write the project and navigate it.
    const child = document.createElement('iframe');
    child.width = 1100;
    child.height = 900;
    document.body.append(child);
    try {
        let opened;
        win.open = (url,name) => { opened = url === 'about:blank' && name === '_blank'; return child.contentWindow; };
        get('Editor').click();
        const preview = () => child.contentDocument?.querySelector('.html-editor-preview-frame.is-visible');
        const ready = () => child.contentDocument?.querySelector('#htmlEditorStatus')?.dataset.state === 'success';
        await until(() => ready() && preview()?.srcdoc, 'preview');
        const tab = child.contentWindow;
        check(opened && !tab.opener && tab.location.pathname.endsWith('/html-editor.html') &&
            tab.location.hash === '#animation','navigation');
        check(preview().srcdoc.includes('class="spin"') && preview().srcdoc.includes('spin 5000ms linear 0ms infinite both'), 'css');
        const editor = child.contentDocument.querySelector('#htmlEditorEditorHost .cm-content');
        child.contentDocument.querySelector('[data-editor-file="index.html"]').click();
        editor.focus();
        check(editor.isContentEditable, 'controls');
        const selection = tab.getSelection();
        selection.selectAllChildren(editor);
        check(selection.toString().includes('spin'), 'selection');
        const replacement = '<p>Another example</p>';
        // Some mobile engines disable insertText even for the focused selection.
        if (!child.contentDocument.execCommand('insertText', false, replacement)) {
            editor.replaceChildren(child.contentDocument.createTextNode(replacement));
            editor.dispatchEvent(new tab.InputEvent('input',{bubbles:true, inputType:'insertReplacementText'}));
        }
        await until(() => ready() && preview()?.srcdoc.includes('Another example'), 'sync');
        await until(() => sessionStorage.getItem('phcode.htmlEditor.animation.v1')?.includes('Another example'), 'sync');
        const previous = child.contentDocument;
        tab.location.reload();
        await until(() => previous !== child.contentDocument && ready() && preview()?.srcdoc.includes('Another example'), 'sync');
        check(localStorage.getItem(key) === draft && output() === text &&
            tab.location.hash === '#animation' && tab.location.pathname === '/tools/html-editor.html', 'sync');
        tab.location.replace('/tools/html-editor.html');
        await until(() => ready() && preview()?.srcdoc.includes('Keep my saved work'), 'recovery');
        check(localStorage.getItem(key) === draft, 'recovery');
    } finally {
        child.remove();
        localStorage.removeItem(key);
    }
}
