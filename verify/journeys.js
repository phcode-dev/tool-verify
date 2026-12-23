import { check } from './controls.js';

export function convert(ui, item) {
    const dark = item.background === 'dark';
    const transparent = item.opacity === 'zero';
    const values = transparent
        ? {code:'#0000FF00', triplet:'rgba(0, 0, 255, 0)', hue:'hsla(240, 100%, 50%, 0)'}
        : {code:'#0000FF', triplet:'rgb(0, 0, 255)', hue:'hsl(240, 100%, 50%)'};
    const comparison = dark ? '#000000' : '#FFFFFF';
    const {change, read, el} = ui;
    el('reset').click();
    check(read('code').toUpperCase() === '#FF8C42', 'reset');
    change('paper', comparison);
    change(item.input, values[item.input]);
    check(!el(item.input).hasAttribute('aria-invalid'));
    for (const [field, expected] of Object.entries(values)) check(read(field) === expected);
    check(read('well').toUpperCase() === '#0000FF');
    check(Number(read('alpha')) === (transparent ? 0 : 100));
    check(read('paper') === comparison);
    // Pure blue has relative luminance 0.0722. A clear foreground matches the paper.
    const ratio = transparent ? 1 : dark ? 0.1222 / 0.05 : 1.05 / 0.1222;
    check(ui.ratio() === ratio.toFixed(2) + ':1', 'preview');
}

export function adjust(ui, id) {
    const {change, read, ratio} = ui;
    change('code', '#11223380');
    change('paper', '#FFFFFF');
    const solid = () => read('well').toLowerCase();
    const state = () => [read('code'), read('triplet'), read('hue'), read('alpha')].join('|');
    const initial = state(), contrast = ratio();
    check(read('code') === '#11223380' && Number(read('alpha')) === 50.2);
    if (id === 'fade-restore') {
        change('alpha', 0);
        check(solid() === '#112233' && read('paper') === '#FFFFFF');
        check(read('code') === '#11223300' && ratio() === '1.00:1');
        change('alpha', 50.2);
        check(read('paper') === '#FFFFFF' && state() === initial && contrast === ratio());
    } else if (id === 'compare-restore') {
        change('paper', '#000000');
        check(state() === initial && ratio() !== contrast);
        change('paper', '#FFFFFF');
        check(state() === initial && ratio() === contrast);
    } else {
        check(id === 'replace-hue');
        change('well', '#556677');
        check(read('code') === '#55667780' && read('triplet') === 'rgba(85, 102, 119, 0.502)');
        check(Number(read('alpha')) === 50.2 && read('paper') === '#FFFFFF');
    }
}
