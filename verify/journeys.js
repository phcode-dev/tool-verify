import { assert, copy, until } from './controls.js';
import { labels } from './locales.js';

const sample = 'select 37 as trays from kitchen where stock>51;';
const pretty = spaces => ['SELECT','  37 AS trays','FROM','  kitchen','WHERE','  stock > 51;']
    .join('\n').replaceAll('\n  ','\n'+' '.repeat(Number(spaces)));
const cm = ui => ui.find('#sqlInputEditor .cm-content[contenteditable=true]');
const result = ui => ui.get('sqlOutput').value;

async function paste(ui) {
    await until(() => cm(ui),'initial');
    ui.click('sqlClearBtn');
    const text = new ui.win.DataTransfer();
    text.setData('text/plain',sample);
    const node = cm(ui);
    node.focus();
    const pasteEvent = new ui.win.ClipboardEvent('paste',{ clipboardData:text,bubbles:true,cancelable:true });
    // Some engines create a separate, empty data store on a synthetic event.
    const clip = pasteEvent.clipboardData;
    if (clip && !clip.getData('text/plain')) clip.setData('text/plain',sample);
    assert(clip?.getData('text/plain') === sample, 'events');
    node.dispatchEvent(pasteEvent);
    await until(() => ui.get('sqlInput').value === sample,'events');
}
export async function tryExample(ui, item) {
    await paste(ui);
    ui.write('sqlDialect',item.sample);
    ui.write('sqlIndent',item.spaces);
    ui.click('sqlFormatBtn');
    assert(result(ui) === pretty(item.spaces) && !ui.get('sqlDownloadBtn').disabled);
    assert(ui.get('sqlInput').value === sample && ui.get('sqlDialect').value === item.sample);
    await copy(ui,'sqlCopyBtn',result(ui));
}

export async function retain(ui,code) {
    await paste(ui);
    ui.write('sqlDialect','postgresql');
    ui.write('sqlIndent','4');
    ui.click('sqlFormatBtn');
    await labels(ui,code,'#sqlFormatBtn,#sqlExampleBtn,#sqlCopyBtn,#sqlDownloadBtn,#sqlDialect,#sqlIndent,#sqlKeywordCase,#sqlClearBtn');
    assert(result(ui) === pretty(4) && ui.get('sqlInput').value === sample && cm(ui).textContent === sample, 'active-language');
    assert(ui.get('sqlIndent').value === '4' && ui.get('sqlDialect').value === 'postgresql', 'active-language');
}

export async function action(ui, id) {
    const { get, click, write, win } = ui;
    await paste(ui);
    if (id === 'discard-pending' || id === 'forget-history') {
        click('sqlClearBtn');
        if (id === 'forget-history') {
            cm(ui).focus();
            for (const key of ['ctrlKey','metaKey']) cm(ui).dispatchEvent(new win.KeyboardEvent('keydown',
                { key:'z',code:'KeyZ',keyCode:90, [key]:true, bubbles:true, cancelable:true }));
        }
        await new Promise(resolve => setTimeout(resolve,500));
        const copyOfEditor = cm(ui).cloneNode(true);
        copyOfEditor.querySelectorAll('.cm-placeholder[aria-hidden="true"]').forEach(node => node.remove());
        assert(!result(ui) && !copyOfEditor.textContent && !get('sqlInput').value &&
            get('sqlCopyBtn').disabled && get('sqlDownloadBtn').disabled, 'reset');
    } else if (id === 'smaller-indent') {
        write('sqlDialect','sqlite');
        write('sqlIndent','4');
        assert(result(ui) === pretty(4));
        write('sqlIndent','2');
        assert(result(ui) === pretty(2) && get('sqlDialect').value === 'sqlite' && get('sqlInput').value === sample);
    } else if (id === 'dialect-toggle') {
        write('sqlKeywordCase','lower');
        write('sqlDialect','mysql');
        write('sqlDialect','postgresql');
        assert(result(ui) === pretty(2).toLowerCase() && get('sqlInput').value === sample);
    } else {
        click('sqlFormatBtn');
        await copy(ui,'sqlCopyBtn',pretty(2),true);
        assert(result(ui) === pretty(2), 'copy');
    }
}
