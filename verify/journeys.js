import { until, requireThat as ok, bounds, resize } from './controls.js';
import { visit } from './entry.js';
import { change, inspect } from './locales.js';
import { pages } from './plan.js';

export const base = '<h1>Oaks</h1><script>addEventListener("load",()=>{const n=document.querySelector("h1");console.log("Tree="+n.textContent+" "+getComputedStyle(n).color)})</script>';
export const theme = 'h1{color:rgb(42, 68, 81)!important}';
export const code = 'document.querySelector("h1").textContent="Birch";';

export async function setup(ui) {
    ui.click('AutoRun');
    ui.edit('page',base);
    ui.edit('theme','h1{color:#010203!important}');
    ui.edit('code','// Ready');
    ui.click('Run');
    await ui.phase('success');
    await until(() => ui.logs().includes('Tree=Oaks rgb(1, 2, 3)'), 'preview');
}

export async function checkFile(ui, { source, target, auto }) {
    await setup(ui);
    if (auto) ui.click('AutoRun');
    const text = { page:base.replace('Oaks','Pine'), theme, code }[source];
    const stamp = {page:'Tree=Pine',theme:'Tree=Oaks rgb(42, 68, 81)',code:'Tree=Birch'}[source];
    const before = ui.pane();
    ui.edit(source,text);
    await ui.phase(auto ? 'success' : 'paused');
    if (auto) await until(() => ui.logs().includes(stamp), 'preview');
    const prior = ui.pane();
    await change(ui,target);
    const active = ui.doc.querySelector('[data-editor-file][aria-selected=true]');
    ok(active?.dataset.editorFile === {page:'index.html',theme:'style.css',code:'script.js'}[source], 'controls');
    ok(ui.read() === text && ui.get('AutoRun').checked === auto, 'selection');
    ok(prior === ui.pane(), 'preview');
    if (!auto) {
        ok(before === ui.pane() && ui.logs().includes('Tree=Oaks rgb(1, 2, 3)') && !ui.logs().includes(stamp),'preview');
        ui.click('Run');
    }
    await ui.phase('success');
    await until(() => ui.logs().includes(stamp),'preview');
}

async function sendClick(ui, count) {
    ui.pane().contentWindow.postMessage('garden-demo','*');
    await until(() => ui.logs().includes('Output=Hello! You clicked ' + count + ' time'), 'events');
}

async function garden(ui) {
    ui.edit('page', ui.read() + '<script>addEventListener("message",e=>{' +
        'if(e.data!=="garden-demo")return;' +
        'document.getElementById("greet").click();' +
        'console.log("Output="+document.getElementById("message").textContent);' +
        'const h=document.querySelector("h1");console.log(h.textContent,getComputedStyle(h).color)' +
        '})</script>');
    await ui.phase('success');
    ui.tab('Preview');
    await sendClick(ui,1);
    await until(() => ui.logs().includes('rgb(194, 86, 12)') && ui.logs().includes('Hello, world!'), 'css');
}

async function savedDocument({click,win}) {
    const blobs = new Map();
    const create = win.URL.createObjectURL;
    const proto = win.HTMLAnchorElement.prototype;
    const original = proto.click;
    let result;
    try {
        win.URL.createObjectURL = value => {
            const key = create.call(win.URL,value);
            blobs.set(key, value);
            return key;
        };
        proto.click = function () {
            if (this.download === 'index.html') result = blobs.get(this.href);
        };
        click('Download');
    } finally {
        proto.click = original;
        win.URL.createObjectURL = create;
    }
    ok(result, 'labels');
    return result.text();
}

async function exportPage(ui) {
    const { click, edit, win, pane } = ui;
    const before = pane();
    click('AutoRun');
    const first = '<h1>Lake</h1>';
    // Gecko can return an empty computed value even at load, before the first layout.
    const last = code + 'addEventListener("load",()=>requestAnimationFrame(()=>{' +
        'const h=document.querySelector("h1");parent.postMessage([h.textContent,getComputedStyle(h).color],"*")}));';
    edit('page',first);
    edit('theme',theme);
    edit('code',last);
    await change(ui,'de');
    await ui.phase('paused');
    const html = await savedDocument(ui);
    ok(html.includes(first) && html.includes(theme) && html.includes(last), 'selection');
    const preview = document.createElement('iframe');
    preview.setAttribute('sandbox','allow-scripts');
    let content;
    function report(e) {
        if (e.source === preview.contentWindow && e.origin === 'null') content = e.data;
    }
    addEventListener('message', report);
    try {
        // Cross-origin frames below the viewport can stop receiving animation
        // frames. Keep the exported page visible while checking its first paint.
        preview.style.cssText = 'position:fixed;top:0;left:0';
        preview.srcdoc = html;
        document.body.append(preview);
        await until(() => content, 'load-timeout');
        ok(content[0] === 'Birch' && content[1] === 'rgb(42, 68, 81)', 'css');
    } finally {
        preview.remove();
        removeEventListener('message',report);
    }
    ok(before === pane() && !ui.get('AutoRun').checked, 'sync');
}

export async function checkTask(ui,id) {
    const {get,phase,tab,pane,click,doc,win,frame,read,edit,resizing,logs,input,pulse} = ui;
    const editPage = async text => {
        edit('page',text);
        await phase('success');
        ok(pane().srcdoc.includes(text), 'preview');
    };
    if (id === 'temporary-note') {
        const notice = get('ExampleNote');
        ok(pane().srcdoc.includes('Temporary banner'), 'preview');
        for (const lang of ['en','ml','ar']) {
            if (lang !== 'en') {
                const translated = await change(ui,lang);
                ok(notice.textContent === translated.HTML_EDITOR_EXAMPLE_NOTE, 'labels');
            }
            for (const width of [320,880,1199,1200,1440]) {
                await resize(ui,width);
                const rect = notice.getBoundingClientRect();
                ok(rect.height > 8 && rect.width > 18 && rect.left >= -1 &&
                    rect.right <= ui.win.innerWidth+1 && notice.scrollWidth <= notice.clientWidth+1,'bounds');
                ok(get('DraftNote').hidden && pane().srcdoc.includes('Temporary banner'), 'preview');
            }
        }
        ok(localStorage.getItem('phcode.htmlEditor.draft.v1')?.includes('Normal project'), 'recovery');
        return;
    }
    if (id === 'download-document') return exportPage(ui);
    if (id === 'switch-first') {
        const selector = '.language-option[data-lang=es]';
        await until(() => doc.querySelector(selector));
        doc.querySelector(selector).click();
        return until(() => frame.contentDocument !== doc && frame.contentDocument?.location.pathname === pages[3].path &&
            frame.contentDocument.getElementById('htmlEditorStatus')?.dataset.state === 'success', 'navigation');
    }
    if (id === 'unfinished-run') {
        ok(!get('AutoRun').checked && get('NoticeText').textContent.includes("didn't finish"));
        await change(ui,'es');
        await phase('paused');
        ok(!get('AutoRun').checked);
        click('Run');
        return phase('success');
    }
    if (id === 'hold-code') {
        await setup(ui);
        resizing(390);
        edit('code',code);
        const previous = pane();
        for (const lang of ['ar','es','en']) {
            await change(ui,lang);
            await phase('paused');
            ok(pane() === previous && !get('AutoRun').checked && read() === code);
            ok(get('Viewport').value === '390' && get('JsTab').getAttribute('aria-selected') === 'true');
        }
        click('Run');
        return until(() => logs().includes('Tree=Birch'), 'preview');
    }
    if (id === 'keep-width') {
        await editPage('<h1>Shore</h1>');
        tab('Preview');
        resizing(1280);
        const live = pane();
        await resize(ui,844);
        await change(ui,'ar');
        await resize(ui,320);
        bounds(get('Viewport'),doc);
        ok(doc.documentElement.dir === 'rtl' && get('Viewport').value === '1280');
        ok(live === pane() && live.srcdoc.includes('Shore'));
        return;
    }
    if (['intro','live-button','result-page','scroll-result'].includes(id)) {
        const ref = pane();
        ok(ref.getAttribute('sandbox') === 'allow-scripts allow-forms' &&
            ref.referrerPolicy === 'no-referrer' && ref.hasAttribute('credentialless'),'layer');
        await garden(ui);
        if (id === 'intro') return ok(logs().includes('Button clicked 1'));
        if (id === 'scroll-result') {
            resizing(1280);
            const wrap = get('PreviewCanvas');
            await until(() => wrap.scrollWidth > wrap.clientWidth);
            wrap.scrollLeft = 53;
            return until(() => Math.abs(wrap.scrollLeft - 53) < 2, 'events');
        }
        if (id === 'live-button') tab('Code');
        const live = pane();
        await change(ui, id === 'result-page' ? 'fr' : 'pt-br');
        const key = id === 'result-page' ? 'PreviewTab' : 'CodeTab';
        ok(live === pane() && get(key).getAttribute('aria-selected') === 'true');
        tab('Preview');
        return sendClick(ui,2);
    }
    if (id === 'reload' || id === 'history') {
        const original = '<h1>Garden</h1>';
        await editPage(original);
        if (id === 'reload') {
            await until(() => localStorage.getItem('phcode.htmlEditor.draft.v1')?.includes('Garden'));
            ui = await visit(frame,{},true);
            ok(ui.read() === original && ui.pane().srcdoc.includes(original));
        } else {
            await change(ui,'ar');
            edit('page','More',true);
            ok(read().includes('More'));
            pulse('z');
            await until(() => read() === original, 'events');
        }
        ui.click('Reset');
        await until(() => ui.pane()?.srcdoc.includes('Hello, world!'), 'reset');
        if (id === 'history') await change(ui,'fr');
        ok(!ui.get('Undo').hidden, 'reset');
        ui.click('Undo');
        return until(() => ui.pane()?.srcdoc.includes(original), 'reset');
    }
    if (id === 'on-demand') {
        click('AutoRun');
        const old = pane();
        edit('page','<h1>Flowers</h1>');
        await phase('paused');
        ok(pane() === old && !old.srcdoc.includes('Flowers'));
        click('Run');
        await phase('success');
        ok(pane().srcdoc.includes('Flowers'));
        const next = '<h1>Jasmine</h1>';
        edit('page', next);
        await phase('paused');
        const editor = input();
        editor.focus();
        const apple = /Mac|iPhone|iPad|iPod/.test(win.navigator.platform);
        const shortcut = new win.KeyboardEvent('keydown', {
            key:'Enter', code:'Enter', keyCode:13, bubbles:true, cancelable:true,
            ctrlKey:!apple, metaKey:apple
        });
        ok(!editor.dispatchEvent(shortcut),'events');
        await phase('success');
        ok(pane().srcdoc.includes(next), 'preview');
        ok(read() === next && editor.querySelectorAll('.cm-line').length === 1, 'selection');
        return;
    }
    if (['parse','line-number','time-limit'].includes(id)) {
        const scripts = {
            parse:'function pick() {\n  const price = 1;',
            'line-number':'const fruit = null;\nfruit.grow();',
            'time-limit':'const stop = Date.now()+1900;\nwhile(Date.now()<stop) { Math.sqrt(17); }\nconsole.log("resumed");'
        };
        click('AutoRun');
        edit('page','<p>Harvest</p>');
        edit('code',scripts[id]);
        click('Run');
        await phase('error');
        const location = () => doc.querySelector('.html-editor-console-location');
        await until(() => location()?.textContent.includes('script.js:'), 'labels');
        const address = location().textContent.trim();
        ok(pane().srcdoc.includes('Harvest'), 'preview');
        if (id === 'parse') return ok(/^script\.js:[23]$/.test(address), 'labels');
        ok(address === 'script.js:2', 'labels');
        if (id === 'time-limit') {
            ok(logs().includes('Stopped a loop') && logs().includes('resumed'), 'events');
            click('CssTab');
            return ok(get('CssTab').getAttribute('aria-selected') === 'true');
        }
        ok(logs().includes('grow'));
        click('HtmlTab');
        location().click();
        await until(() => get('JsTab').getAttribute('aria-selected') === 'true' &&
            doc.querySelector('.cm-lineNumbers .cm-activeLineGutter')?.textContent === '2','selection');
        return;
    }
    if (id === 'reveal-log') {
        win.scrollTo(0,0);
        click('ConsoleToggle');
        return until(() => {
            const area = get('Console').getBoundingClientRect();
            return area.height > 0 && area.top < win.innerHeight && area.bottom > 0;
        }, 'layout');
    }
    if (id === 'suggest') {
        edit('page',' '.repeat(33)+'<');
        pulse(' ');
        await until(() => doc.querySelector('.cm-tooltip-autocomplete'), 'controls');
        const menu = doc.querySelector('.cm-tooltip-autocomplete');
        ok(menu.closest('[data-clarity-mask=true]'), 'layer');
        await until(() => {
            const panel = get('EditorShell').getBoundingClientRect();
            const list = menu.getBoundingClientRect();
            const option = menu.querySelector('li')?.getBoundingClientRect();
            return option && option.height > 0 && option.bottom <= list.bottom + 1 &&
                list.top >= panel.top - 1 && list.bottom <= Math.min(panel.bottom, win.innerHeight) + 1;
        }, 'bounds');
        const target = get('JsTab'), box = target.getBoundingClientRect();
        ok(target.contains(doc.elementFromPoint(box.x+box.width/2,box.y+box.height/2)), 'layer');
        click('JsTab');
        ok(target.getAttribute('aria-selected') === 'true','controls');
        return;
    }
    if (['download-fit','continue-editing','short-source'].includes(id)) {
        if (id === 'download-fit') await resize(ui,320);
        if (id === 'continue-editing') ok(!get('Handoff').getClientRects().length && !get('CommandCta').getClientRects().length,'initial');
        await editPage('<h1>Willow</h1>');
        if (id === 'short-source') {
            const scroller = doc.querySelector('#htmlEditorEditorHost .cm-scroller');
            const range = hasMore => until(() => (scroller.scrollHeight > scroller.clientHeight) === hasMore &&
                win.getComputedStyle(scroller).overscrollBehaviorY === (hasMore ? 'contain' : 'auto'), 'events');
            await range(false);
            // CodeMirror renders only a viewport. Check the complete preview and export.
            const source = Array.from({length:140},(_,i) => '<p>Cloud-' + i + '</p>').join('\n');
            ui.paste('page',source);
            await until(() => pane()?.srcdoc.includes(source),'preview');
            await phase('success');
            ok((await savedDocument(ui)).includes(source),'preview');
            await range(true);
            await editPage('<h1>Pine</h1>');
            await range(false);
            return;
        }
        if (id === 'download-fit') await change(ui,'de');
        await until(() => get('Handoff').dataset.state === 'cta','controls');
        for (const key of ['CommandCta','HandoffDownload']) {
            const link = get(key);
            ok(link.target === '_blank' && link.href === win.location.origin+'/', 'labels');
            bounds(link,doc);
        }
        return;
    }
    if (id.startsWith('bar-')) {
        await resize(ui,{'bar-s':320,'bar-m':360,'bar-l':375}[id]);
        ok(get('Run').hidden);
        click('AutoRun');
        const area = get('').getBoundingClientRect();
        for (const key of ['Reset','Copy','Download','Run','AutoRun']) {
            const el = get(key);
            const box = el.getBoundingClientRect();
            ok(box.width && box.left>=area.left && box.right <= area.right+1, 'bounds');
        }
        return;
    }
    if (id === 'small-panels') {
        ok(win.getComputedStyle(get('CodePane')).visibility === 'visible' &&
            win.getComputedStyle(get('PreviewPane')).visibility === 'hidden');
        tab('Preview');
        await until(() => win.getComputedStyle(get('PreviewPane')).visibility === 'visible' &&
            win.getComputedStyle(get('CodePane')).visibility === 'hidden', 'controls');
        ok(pane().srcdoc.includes('Hello, world!') && doc.documentElement.scrollWidth <= win.innerWidth,'layout');
        return;
    }
    if (id === 'desktop-width' || id === 'pocket-width') {
        const width = win.innerWidth;
        await garden(ui);
        const canvas = get('PreviewCanvas');
        for (const device of [1280,768,390]) {
            resizing(device);
            await until(() => Math.abs(pane().getBoundingClientRect().width - device) <= 1, 'layout');
            ok(pane().clientWidth === device && doc.documentElement.scrollWidth <= win.innerWidth,'layout');
            if (device <= canvas.clientWidth) continue;
            await until(() => Math.abs(canvas.scrollLeft - (device - canvas.clientWidth)/2) <= 1, 'alignment');
            ok(Math.abs(canvas.scrollWidth - device) <= 1 && Math.abs(canvas.clientHeight - pane().clientHeight) <= 1, 'bounds');
            if (device === 1280) {
                canvas.scrollLeft = 41;
                await resize(ui,width+20);
                ok(Math.abs(canvas.scrollLeft - 41) <= 1,'events');
                const old = pane();
                click('AutoRun');
                click('Run');
                await until(() => pane() && pane() !== old, 'preview');
                ok(Math.abs(canvas.scrollLeft - 41) <= 1,'events');
            }
        }
        return;
    }
    if (id === 'quick-repeat') {
        const first = pane();
        click('AutoRun');
        edit('page','<p>Sketch two</p>');
        edit('code','onmessage = ({data}) => { if (data === "next-page") location.assign("about:blank") }');
        click('Run');
        await phase('success');
        const active = pane();
        ok(active !== first && active.srcdoc.includes('Sketch two'), 'preview');
        let rollback, retried = false;
        const watch = new win.MutationObserver(() => {
            if (get('Status').dataset.state !== 'error' || get('Notice').hidden) return;
            watch.disconnect();
            rollback = pane();
            get('Run').click();
            retried = true;
        });
        watch.observe(get('Status'), { attributes:true, attributeFilter:['data-state'] });
        try {
            active.contentWindow.postMessage('next-page','*');
            await until(() => retried, 'navigation');
        } finally {
            watch.disconnect();
        }
        ok(rollback === first, 'preview');
        await phase('success');
        const fresh = pane();
        ok(fresh !== first && fresh.srcdoc.includes('Sketch two') && get('Notice').hidden, 'preview');
        ok(doc.querySelectorAll('.html-editor-preview-frame.is-visible').length === 1, 'preview');
        fresh.contentWindow.postMessage('next-page','*');
        await phase('error');
        ok(!get('Notice').hidden && pane() === first, 'navigation');
        return;
    }
    if (id === 'stay') {
        await editPage('<p>Staying</p>');
        const prior = pane();
        const restored = async () => {
            await until(() => !get('Notice').hidden && get('NoticeText').textContent.includes('Navigation is blocked'), 'navigation');
            ok(get('Status').dataset.state === 'error', 'navigation');
            ok(doc.querySelectorAll('.html-editor-preview-frame.is-visible').length === 1, 'preview');
            ok(pane() === prior && pane().srcdoc.includes('Staying'), 'preview');
        };
        click('AutoRun');
        edit('code','setTimeout(()=>{ location.href="about:blank" },400)');
        edit('page','<p>Leaving</p>');
        click('Run');
        // Navigation can finish between two observations of the status.
        await restored();

        // Exercise the committed preview as well. Trigger its navigation
        // only after observing the new content and the successful render.
        edit('code','addEventListener("message", e => { if (e.data === "leave-preview") location.href="about:blank" })');
        click('Run');
        await phase('success');
        const next = pane();
        ok(next && next !== prior && next.srcdoc.includes('<p>Leaving</p>'), 'preview');
        ok(get('Notice').hidden, 'navigation');
        next.contentWindow.postMessage('leave-preview','*');
        return restored();
    }
    if (['inline-button','local-form','notice','restrictions','keep-focus','field'].includes(id)) {
        click('AutoRun');
        const form = '<form><button>Join</button></form>';
        const start = 'addEventListener("load",()=>{';
        const inputDemo = '<label>Song<input id="song"></label>';
        const [html,script,stamp] = {
            'inline-button': ['<button onclick="joinGroup()">Join</button>',
                'function joinGroup(){console.log("Member");}'+start+'document.querySelector("button").click()})','Member'],
            'local-form': [form,'document.forms[0].onsubmit = e=>{ e.preventDefault(); console.log("In list"); };'+
                start+'document.querySelector("button").click()})','In list'],
            notice: ['<p>Notice</p>','alert("Welcome back")','Welcome back'],
            restrictions: ['<a href="https://example.invalid/">Go</a>'+form,
                start+'fetch("https://example.invalid/").catch(()=>console.log("request-rejected"));'+
                'console.log("window-null",window.open("https://example.invalid/")===null);'+
                'document.querySelector("a").click();document.querySelector("button").click()})','request-rejected'],
            'keep-focus': [inputDemo, 'document.querySelector("input").focus()',''],
            field: [inputDemo, 'addEventListener("message",e=>{if(e.data==="note"){const f=document.querySelector("input");'+
                'f.focus();f.value+="do";console.log("Song="+f.value)}});','']
        }[id];
        edit('code',script);
        edit('page',html);
        click('Run');
        await phase('success');
        if (stamp) await until(() => logs().includes(stamp),'events');
        if (id === 'notice') ok(!get('Dialog').hidden && get('DialogMessage').textContent === stamp,'layer');
        if (id === 'restrictions') {
            ok(logs().includes('window-null true') && logs().includes("Links don't open") && logs().includes('Form submission is blocked'),'layer');
        }
        if (id === 'keep-focus') {
            await until(() => doc.activeElement === input(),'selection');
            edit('page','More',true);
            ok(read() === html + 'More','selection');
        }
        if (id === 'field') {
            for (const message of ['Song=do','Song=dodo']) {
                pane().contentWindow.postMessage('note','*');
                await until(() => logs().includes(message),'events');
                if (message === 'Song=do') click('CssTab');
            }
            click('HtmlTab');
            ok(read() === html);
        }
        return;
    }
    throw Error('initial');
}

let active;
export async function run(frame, item) {
    if (active) {
        const fresh = document.createElement('iframe');
        active.replaceWith(fresh);
        active = fresh;
    } else active = frame;
    const ui = await visit(active, item);
    if (item.source) return checkFile(ui, item);
    if (item.language) return inspect(ui, item.language);
    return checkTask(ui, item.id);
}
