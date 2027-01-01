import { pages } from './plan.js';
import { uiFor, requireThat as ok, until } from './controls.js';

export const sample = 'Color,Hex\nLilac,008\nPlum,015';
export const cells = ['Color','Hex','Lilac','008','Plum','015'];

export function grid(root) {
    return Array.from(root.querySelectorAll('th,td'), cell => {
        const copy = cell.cloneNode(true);
        for (const br of copy.querySelectorAll('br')) br.replaceWith('\n');
        return copy.textContent;
    });
}

export function compare(root, expected = cells) {
    ok(JSON.stringify(grid(root)) === JSON.stringify(expected), 'preview');
}

export const finish = ui => until(() => !ui.get('htDownload').disabled && ui.get('htPreview').querySelector('table'), 'preview');

export async function picture(ui) {
    ui.click('htCodeBtn');
    await until(() => !ui.get('htCode').hidden && ui.doc.querySelector('#htCode .cm-content'), 'controls');
}

export async function visit(frame, pause, viewer = false) {
    localStorage.removeItem('phcode-language');
    const destination = viewer ? '/tools/html-viewer.html' : pages[0].path;
    const old = frame.contentDocument;
    frame.width = 390;
    frame.height = 826;
    frame.src = destination;
    await until(() => {
        const doc = frame.contentDocument;
        return doc && doc !== old && doc.location.pathname === destination && doc.querySelector('footer') &&
            doc.getElementById(viewer ? 'htmlFileInput' : 'htInput');
    }, 'navigation');
    const ui = uiFor(frame);
    if (Number.isInteger(pause)) {
        await until(async () => (await fetch('/waiting/'+pause)).ok, 'startup-timeout');
        try {
            ok(ui.get('htExample').disabled && ui.get('htDownload').disabled, 'initial');
            if (pause === 0) ui.load(sample,'first.csv');
            else if (pause===1) ui.type(sample);
            else {
                ui.get('htSeparator').value='comma';
                ui.get('htSeparator').dispatchEvent(new ui.win.Event('change',{bubbles:true}));
                if (pause===2) ui.load(sample,'shades.tsv');
            }
        } finally {
            ok((await fetch('/resume/'+pause)).ok, 'events');
        }
    }
    await until(() => ui.doc.readyState === 'complete' && (viewer || !ui.get('htExample').disabled), 'load-timeout');
    if (!viewer) ok(ui.doc.querySelector('.tools-cta-actions a[data-destination=downloads]')?.href===new URL('/downloads.html',ui.doc.URL).href,'controls');
    ok(ui.doc.querySelector('[rel=canonical]').href === 'https://phcode.dev' + destination, 'page-language');
    if (pause===0 || pause===1) {
        await finish(ui);
        compare(ui.get('htPreview'));
        ok(ui.input.value === sample);
        if (!pause) ok(ui.name.textContent === 'first.csv', 'labels');
    }
    return ui;
}
