import { assert, copy } from './controls.js';
import { fit, labels } from './locales.js';

const current = ui => ui.get('caseInput').value;
export function transform(ui, text, mode, result) {
    ui.write('caseInput',text);
    ui.click(ui.find('[data-case-mode="'+mode+'"]'));
    assert(current(ui) === result);
}
export async function tryExample(ui, { mode, sample }) {
    // Writing styles preserve word boundaries. Code styles also split a change of case.
    const input = mode === 'camel' ? 'river_stone'
        : ['pascal', 'snake', 'constant', 'kebab'].includes(mode) ? 'riverStone' : 'rIVer stoNE';
    transform(ui,input,mode,sample);
    await copy(ui,'copyBtn',sample);
    ui.click('undoBtn');
    assert(current(ui) === input, 'recovery');
}
export async function retain(ui, code) {
    const text = 'Blue Sky\nSea Salt';
    if (!ui.get('perLineToggle').checked) ui.click('perLineToggle');
    transform(ui,text,'lower','blue sky\nsea salt');
    await labels(ui,code,'[data-case-mode], #copyBtn, #clearBtn, #downloadBtn, #undoBtn, label[for=perLineToggle]');
    assert(ui.get('perLineToggle').checked && current(ui) === text.toLowerCase(),'active-language');
    ui.click('undoBtn');
    assert(current(ui) === text, 'recovery');
    ui.click(ui.find('[data-case-mode="title"]'));
    await fit(ui,'#titleStyle',true);
}
export async function action(ui, id) {
    if (id === 'change-rules') {
        transform(ui,'my_xml_parser_v2','camel','myXMLParserV2');
        ui.write('preserveList','iOS');
        transform(ui,'find iOS','title','Find iOS');
        ui.write('titleStyle','chicago');
        assert(ui.get('preserveList').value === 'iOS' && current(ui) === 'Find iOS');
    } else {
        transform(ui,'October Sky','upper','OCTOBER SKY');
        await copy(ui,'copyBtn','OCTOBER SKY',true);
        assert(current(ui) === 'OCTOBER SKY', 'copy');
    }
}
