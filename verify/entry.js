import {check, open, waiting, release} from './controls.js';

const fragments = {
    'two-digits': ['code', '#12', '3456', '#123456'],
    'start-over': ['code', '', '#FF00FF', '#FF00FF'],
    'finish-rgb': ['triplet', 'rgb(33, ', '66, 99)', '#214263'],
    'finish-hsl': ['hue', 'hsl(180, ', '100%, 50%)', '#00FFFF']
};

export async function start(frame, {id, step}) {
    const moduleStage = step < 2;
    const slot = moduleStage ? step * 2 : step + 2;
    const ui = await open(frame, slot);
    const {el, read, change, field, append, ready} = ui;
    let verify;
    try {
        check(el('reset').disabled, 'controls');
        if (moduleStage) {
            change('code', '#CC3300');
            if (step === 0) {
                change('triplet', 'rgb(8, 16, 24)');
                change('code', '#804000');
            } else {
                change('alpha', 0);
            }
            el('reset').click();
            verify = () => {
                check(read('code').toUpperCase() === (step === 0 ? '#804000' : '#CC330000'));
                check(read('triplet') === (step === 0 ? 'rgb(128, 64, 0)' : 'rgba(204, 51, 0, 0)'));
                check(Number(read('alpha')) === (step === 0 ? 100 : 0));
            };
        } else if (id === 'replace-code') {
            const target = field('code');
            const value = read('code');
            target.select();
            check(target.selectionEnd === value.length && target.selectionStart === 0, 'selection');
            verify = () => {
                check(read('code') === value && target.selectionStart === 0 && target.selectionEnd === value.length, 'selection');
                append('code', '#00FF0000');
                check(read('code') === '#00FF0000' && ui.ratio() === '1.00:1');
                check(read('triplet') === 'rgba(0, 255, 0, 0)');
            };
        } else if (fragments[id]) {
            const [name, first, rest, expected] = fragments[id];
            change(name, first);
            el(name).setSelectionRange(first.length, first.length);
            verify = () => {
                check(read(name) === first && el(name).selectionStart === first.length, 'selection');
                check(el(name).getAttribute('aria-invalid') === 'true', 'initial');
                append(name, rest);
                check(read(name) === first + rest && read('code').toUpperCase() === expected);
                check(!el(name).hasAttribute('aria-invalid'), 'recovery');
                check(read('well').toUpperCase() === expected);
            };
        } else if (id === 'cursor-position') {
            change('paper', '#bb');
            change('code', '#00ccEE');
            el('code').setSelectionRange(3, 5);
            verify = () => {
                check(read('code') === '#00ccEE' && el('code').selectionStart === 3 && el('code').selectionEnd === 5, 'selection');
                check(read('paper') === '#bb' && el('paper').getAttribute('aria-invalid') === 'true');
                append('code', '11');
                check(read('triplet') === 'rgb(0, 17, 238)');
                change('paper', '#FFFFFF');
                check(!el('paper').hasAttribute('aria-invalid'), 'recovery');
            };
        } else {
            const win = id === 'prefer-code' ? 'code' : 'triplet';
            check(win === 'code' || id === 'prefer-triplet', 'initial');
            const inputs = {code:'#FF0000', triplet:'rgb(0, 255, 0)'};
            const lose = win === 'code' ? 'triplet' : 'code';
            change(win, inputs[win]);
            change(lose, inputs[lose]);
            change('paper', '#000000');
            change(win, inputs[win]);
            verify = () => {
                check(read('code') === (win === 'code' ? '#FF0000' : '#00FF00'));
                check(read('triplet') === (win === 'code' ? 'rgb(255, 0, 0)' : inputs[win]));
                check(read('paper') === '#000000' && ui.ratio() === (win === 'code' ? '5.25:1' : '15.30:1'));
            };
        }
    } finally {
        await release(slot);
        if (moduleStage) {
            await waiting(slot + 1);
            await release(slot + 1);
        }
    }
    await ready();
    verify();
}
