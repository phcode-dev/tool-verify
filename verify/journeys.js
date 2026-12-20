import { frame, read, check, until, press, open, paste, assertResult } from './entry.js';
import { change } from './locales.js';
import { setIndent } from './controls.js';

export async function checkSettings() {
    const doc = await open({ width: 360 });
    const controls = () => Array.from(doc.querySelectorAll('.html-formatter-settings select'));
    const panel = read(doc, '.html-formatter-settings-disclosure');
    const summary = '.html-formatter-settings-disclosure summary';
    const changeWidth = async (width, visible) => {
        frame.width = width;
        const pane = read(doc, '#htmlFormatterInputPane');
        await until(() => doc.defaultView.innerWidth === width &&
            pane.getAttribute('role') === (width > 900 ? 'region' : 'tabpanel'), 'layout');
        check(panel.open === visible && controls().length === 3, 'layout');
        for (const field of controls()) {
            const box = field.getBoundingClientRect();
            check(visible ? box.width >= 44 && box.height >= 44 : !box.height, 'bounds');
        }
    };
    const original = '<aside><p>Harbor</p></aside>';
    await change(doc, 'bg');
    await paste(doc, original);
    press(doc, '#htmlFormatBtn');
    const output = space => '<aside>\n' + space + '<p>Harbor</p>\n</aside>';
    await assertResult(doc, original, output('  '));
    await changeWidth(360, false);
    press(doc, summary);
    for (const w of [320, 960, 390]) await changeWidth(w, true);
    const options = () => controls().slice(1).map(field => field.value).join('/') +
        '/' + read(doc, '#htmlPreserveNewlines').checked;
    const fixed = options();
    for (const [setting, pad] of [[4, '    '], ['tabs', '\t'], [2, '  ']]) {
        setIndent(doc, setting);
        await assertResult(doc, original, output(pad));
        check(options() === fixed, 'selection');
    }
    press(doc, summary);
    await changeWidth(960, true);
    await changeWidth(320, false);
    await assertResult(doc, original, output('  '));
}
