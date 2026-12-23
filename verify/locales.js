import { check, until, picker } from './controls.js';
import { slug, pages } from './plan.js';

async function changeLanguage(ui, code, message) {
    const response = await fetch('/strings/translated/pages/tools/' + slug + '/' + code + '.json');
    check(response.ok, 'translation');
    const expected = (await response.json()).strings[(picker ? 'COLOR_PICKER_' : 'HEX_TO_RGB_') + message];
    check(expected, 'labels');
    const before = ui.notice();
    ui.language(code).click();
    await until(() => ui.doc.documentElement.lang === code && ui.notice() === expected, 'translation');
    check(ui.frame.contentDocument === ui.doc && ui.notice() !== before, 'switch-language');
}

export async function translate(ui, id) {
    const {read, change, el, ratio} = ui;
    if (id === 'route-unused') {
        ui.language('es').click();
        await until(() => {
            const target = ui.frame.contentDocument;
            return target && target !== ui.doc && target.location.pathname === pages[1].path &&
                target.readyState === 'complete' && target.documentElement?.lang === 'es';
        }, 'navigation');
    } else if (id === 'help-recovery') {
        const old = read('triplet');
        change('code', '#1Q');
        check(el('code').getAttribute('aria-invalid') === 'true');
        await changeLanguage(ui, 'es', 'INVALID_HEX');
        check(read('code') === '#1Q' && el('code').getAttribute('aria-invalid') === 'true' && read('triplet') === old);
        change('code', '#800080');
        check(read('triplet') === 'rgb(128, 0, 128)' && !el('code').hasAttribute('aria-invalid'), 'recovery');
    } else {
        check(id === 'keep-working' || id === 'paper-only');
        if (id === 'keep-working') change('code', '#00FFFF00');
        change('paper', '#101020');
        const collect = () => [read('code'), read('paper'), read('triplet'), read('alpha'), ratio()].join('|');
        const original = collect();
        check(read('paper') === '#101020');
        if (id === 'keep-working') check(el('alpha').valueAsNumber === 0 && ratio() === '1.00:1');
        for (const code of ['es', 'en']) {
            await changeLanguage(ui, code, 'STATUS_UPDATED');
            check(collect() === original);
        }
    }
}
