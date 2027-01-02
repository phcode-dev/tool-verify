import { pages } from './plan.js';
import { good, at, until } from './controls.js';
import { waitForHold } from './navigation.js';

// Distinguish a page that has not arrived from one waiting on its
// controls. Keep the same assertions and deadlines, and no page data.
export let timing;
let opened;
async function observed(check, reason, state) {
    let last = performance.now();
    await until(() => {
        const now = performance.now();
        timing.ms = Math.round(now - opened);
        timing.gap = Math.max(timing.gap, Math.round(now - last));
        last = now;
        const ready = check();
        timing.state = ready ? 'ready' : state();
        return ready;
    }, reason);
}

export async function open(frame, target = pages[0], waiting) {
    localStorage.removeItem('phcode-language');
    const previous = frame.contentDocument;
    frame.width = 390;
    frame.height = 865;
    opened = performance.now();
    timing = { state: 'previous', ms: 0, gap: 0 };
    frame.src = target.path;
    await observed(() => frame.contentDocument && frame.contentDocument !== previous &&
        frame.contentDocument.location.pathname === target.path && frame.contentDocument.querySelector('footer'),
    'navigation', () => {
        const doc = frame.contentDocument;
        if (!doc || doc === previous) return 'previous';
        return doc.location.pathname === target.path ? 'loading' : 'destination';
    });
    const ui = at(frame);
    const {get,doc} = ui;
    if (waiting) await waiting(ui);
    await observed(() => !get('Copy').matches(':disabled') && doc.querySelector('button.language-option[data-lang="de"]'),
        'load-timeout', () => get('Copy').matches(':disabled') ? 'control' : 'loading');
    good(doc.documentElement.lang.toLowerCase() === target.locale &&
        doc.querySelector('[rel=canonical]').href === 'https://phcode.dev'+target.path, 'page-language');
    return ui;
}

export async function first(frame) {
    return open(frame, pages[0], async ({get,doc,press,out}) => {
        await waitForHold(0, 12000);
        try {
            for (const element of get('Workbench').querySelectorAll('button,input,select')) {
                good(element.matches(':disabled'), 'controls');
            }
        } finally { good((await fetch('/resume/0')).ok); }
        await observed(() => !get('Radial').matches(':disabled'), 'action-timeout', () => 'control');
        press('Radial');
        good(out().startsWith('background-image: radial-gradient(circle at 50% 50%, '),'css');
        await waitForHold(1,12000);
        const groups = [];
        try {
            for (const button of doc.querySelectorAll('.tool-guide-row .tool-accordion-toggle')) {
                const items = [...button.closest('.tool-guide-row').querySelectorAll('details')];
                const expand = items.some(el => !el.open);
                button.click();
                groups.push({button,items,expand});
            }
            good(groups.length === 2 && groups.reduce((n,g)=>n+g.items.length,0) === 11,'controls');
        } finally { good((await fetch('/resume/1')).ok); }
        await observed(() => doc.querySelector('button.language-option[data-lang="es"]'),
            'language-menu', () => 'control');
        const response = await fetch(pages[0].delays[1]);
        good(response.ok,'translation');
        const {strings} = await response.json();
        for (const {button,items,expand} of groups) {
            const label = strings[expand ? 'PRICING_FAQ_COLLAPSE_ALL' : 'PRICING_FAQ_EXPAND_ALL'];
            good(items.every(el => el.open === expand) && button.title === label &&
                button.getAttribute('aria-label') === label, 'labels');
        }
    });
}

// Real popups require user activation. Use a same-origin child to check
// the blank target, transferred CSS, destination and the actual editor.
export async function example(ui, declaration, otherWindow) {
    const {win,get,press} = ui;
    const box = document.createElement('iframe');
    box.width = 940;
    box.height = 750;
    document.body.append(box);
    const previous = win.open;
    let asked = false;
    try {
        win.open = (url,name) => {
            asked = url === 'about:blank' && name === '_blank';
            return box.contentWindow;
        };
        press('Editor');
        good(asked, 'controls');
        const active = () => box.contentDocument?.querySelector('.html-editor-preview-frame.is-visible');
        await until(() => active()?.srcdoc && box.contentDocument.getElementById('htmlEditorStatus').dataset.state === 'success','preview');
        const tab = box.contentWindow, address = tab.location;
        good(!tab.opener && address.pathname === '/tools/html-editor.html' && address.hash === '#example','navigation');
        const note = box.contentDocument.getElementById('htmlEditorExampleNote');
        good(note && note.offsetHeight > 0 && active().srcdoc.includes(declaration), 'preview');
        good(get('Code').textContent === declaration,'sync');
        if (otherWindow) await otherWindow(box, active);
    } finally {
        win.open = previous;
        box.remove();
    }
}
