import { expect, until } from './controls.js';

const amber = [216, 113, 9, 255], mint = [12, 152, 124, 255];
const white = [255, 255, 255, 255], clear = [0, 0, 0, 0], blue = [29, 78, 216, 255];
const svg = (w, h, body) => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '">' + body + '</svg>';
const colorField = '<rect width="100%" height="100%" fill="#0c987c"/>';
const stencil = svg(64, 64, '<path d="M0 0h16v64H0z" fill="#d87109"/><path d="M32 0h32v32H32z" fill="#0c987c"/>');
const stencilPixel = (side, paper = false) => (x, y) => {
    if (x < side / 4) return amber;
    if (x >= side / 2 && y < side / 2) return mint;
    return paper ? white : clear;
};

export async function checkStencil(ui, { path, width, paper }) {
    const name = path === 'clipboard' ? 'icon.png' : 'print.card.png';
    if (path === 'clipboard') await ui.paste(stencil);
    else {
        const file = ui.transfer('print.card.SVG', stencil);
        if (path === 'drag') await ui.drop(file);
        else if (path === 'picker') await ui.open(file);
        else throw Error('selection');
    }
    expect(ui.source.value === stencil && ui.width.value === '64' &&
        ui.el('pngSize').textContent === '64 × 64', 'initial');
    if (paper) await ui.update(() => ui.paper.click());
    expect(ui.paper.checked === paper, 'controls');
    await ui.setWidth(width === 64 ? '' : width);
    await ui.picture(name, width, width, stencilPixel(width, paper));
}

async function sample(ui, side = 64, paper = false) {
    expect(ui.paper.checked === paper && !ui.el('clearSvg').hidden && ui.el('exampleSvg').hidden, 'selection');
    await ui.picture('icon.png', side, side, (x, y) => {
        if (x === 0 && y === 0) return paper ? white : clear;
        if (y === side / 2 && x === side / 2) return white;
        if (y === side / 2 && x === side / 8) return blue;
    });
}

async function loadSample(ui) {
    await ui.update(() => ui.el('exampleSvg').click());
    expect(ui.doc.activeElement === ui.el('clearSvg'), 'controls');
    const drawing = new DOMParser().parseFromString(ui.source.value, 'image/svg+xml');
    expect(drawing.documentElement.getAttribute('viewBox') === '0 0 64 64' &&
        drawing.querySelector('rect')?.getAttribute('fill') === '#1d4ed8' &&
        drawing.querySelector('circle')?.getAttribute('r') === '14', 'initial');
    await sample(ui);
}

function tinyPng() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#d87109';
    ctx.fillRect(0, 0, 1, 1);
    return canvas;
}

async function invalidWidth(ui, value, w, h) {
    await ui.setWidth(value, true);
    expect(ui.status.textContent.includes('4096') && ui.canvas.width === w && ui.canvas.height === h &&
        ui.el('pngSize').textContent === w + ' × ' + h && ui.save.disabled, 'bounds');
}

export const journeys = {
    async 'error-language'(ui) {
        const words = async language => {
            const response = await fetch('/strings/translated/pages/tools/svg-to-png/' + language + '.json');
            expect(response.ok, 'translation');
            const { strings } = await response.json();
            expect(strings.SVG_STATUS_SIZE && strings.SVG_STATUS_OPENING, 'translation');
            return strings.SVG_STATUS_SIZE;
        };
        const large = ui.transfer('above-limit.svg', ' '.repeat(1048577));
        await ui.open(large, true);
        expect(ui.status.textContent === await words('en'), 'labels');
        const toggle = [...ui.doc.querySelectorAll('.language-selector-btn')].find(el => el.getClientRects().length);
        expect(toggle, 'language-menu');
        toggle.click();
        const choice = ui.doc.querySelector('.language-selector.open [data-lang="de"]');
        expect(choice, 'language-menu');
        choice.click();
        await until(() => ui.doc.documentElement.lang === 'de', 'language');
        expect(ui.status.textContent === await words('de') && ui.save.disabled, 'labels');
        expect(!ui.win.performance.getEntriesByType('resource').some(entry =>
            /^\/strings\/translated\/(?:en|de)\.json$/.test(new URL(entry.name).pathname)), 'events');
    },

    'sample-art': loadSample,

    async 'switch-paper'(ui) {
        await loadSample(ui);
        const original = ui.source.value;
        expect(original.trim().length > 0, 'selection');
        for (const checked of [true, false]) {
            await ui.update(() => ui.paper.click());
            await sample(ui, 64, checked);
            expect(ui.source.value === original, 'recovery');
        }
        await ui.setWidth(128);
        await sample(ui, 128);
        expect(ui.source.value === original, 'recovery');
        await ui.setWidth('');
        await sample(ui);
        expect(ui.source.value === original, 'recovery');
    },

    async 'change-drawing'(ui) {
        await loadSample(ui);
        await ui.paste(svg(64, 64, colorField));
        await ui.picture('icon.png', 64, 64, () => mint);
        await ui.open(ui.transfer('draft.svg', stencil));
        expect(ui.source.value === stencil, 'sync');
        await ui.picture('draft.png', 64, 64, stencilPixel(64));
        const banner = svg(48, 32, '<rect width="24" height="16" fill="#d87109"/>' +
            '<rect x="24" y="16" width="24" height="16" fill="#0c987c"/>');
        await ui.open(ui.transfer('banner.rev3.SVG', banner));
        expect(ui.source.value === banner, 'sync');
        await ui.setWidth(96);
        await ui.picture('banner.rev3.png', 96, 64, (x, y) => {
            if (x < 48 && y < 32) return amber;
            if (x >= 48 && y >= 32) return mint;
            return clear;
        });
    },

    async 'keep-last-picture'(ui) {
        await loadSample(ui);
        const before = ui.source.value;
        let paper = false;
        const swatch = await new Promise(resolve => tinyPng().toBlob(resolve, 'image/png'));
        for (const bad of [
            stencil.padEnd(1048577), stencil.replace('<path', '\0<path'),
            new Uint8Array([0xc3, 0x28]), '<label>caption</label>',
            swatch.slice(0, 24),
            '<!DOCTYPE svg [<!ENTITY one "ink"><!ENTITY two "&one;">]>' + stencil
        ]) {
            const attempt = bad instanceof Blob ? ui.transfer('partial.png', bad, 'image/png') :
                ui.transfer('unusable.svg', bad);
            await ui.open(attempt, true);
            expect(ui.source.value === before, 'recovery');
            await sample(ui, 64, paper);
            // Redrawing must keep the active name even after a failed import.
            await ui.update(() => ui.paper.click());
            paper = !paper;
            await sample(ui, 64, paper);
        }
        // A browser can draw its broken-image icon for a missing reference.
        // Check our own ink and the untouched margin alongside the reference.
        await ui.paste(svg(40, 20, '<image width="20" height="20" href="https://picture.invalid/sky.png"/>' +
            '<rect x="24" width="16" height="20" fill="#0c987c"/>'));
        await ui.picture('icon.png', 40, 20, x => x >= 24 ? mint : x >= 20 ? clear : null);
        await ui.paste(svg(9, 27, colorField));
        await ui.picture('icon.png', 9, 27, () => mint);
        await invalidWidth(ui, 4096, 9, 27);
        await ui.paste('');
        expect(ui.save.disabled && ui.canvas.hidden && !ui.el('exampleSvg').hidden, 'reset');
    },

    async 'mixed-markup'(ui) {
        for (const [example, extra] of [
            ['script', '<script>window.sampleScriptRan = true</script>'],
            ['link', '<link xmlns="http://www.w3.org/1999/xhtml" rel="help" href="https://picture.invalid/help"/>'],
            ['comment', '<!-- notes on <!ENTITY and <script> -->'],
            ['foreign', '<foreignObject width="18" height="12"><p xmlns="http://www.w3.org/1999/xhtml">Sample</p></foreignObject>']
        ]) {
            await ui.paste(svg(18, 12, colorField + extra));
            await ui.picture('icon.png', 18, 12, () => mint, example);
        }
        await ui.paste('<!DOCTYPE svg [<!ENTITY ink "ochre">]>' + svg(23, 16, colorField));
        await ui.picture('icon.png', 23, 16, () => mint, 'entity');
        await ui.paste('<svg xmlns="http://www.w3.org/2000/svg">' + colorField + '</svg>');
        await ui.picture('icon.png', 300, 150, () => mint, 'unsized');
        await ui.paste(svg(1, 1, '<image width="1" height="1" href="' + tinyPng().toDataURL() + '"/>'));
        await ui.picture('icon.png', 1, 1, () => amber, 'inline-png');
        const inline = '<image width="1" height="1" xmlns:xlink="http://www.w3.org/1999/xlink" xlink:href="' +
            tinyPng().toDataURL() + '"/>';
        await ui.paste(svg(2, 1, colorField + inline));
        await ui.picture('icon.png', 2, 1, x => x === 0 ? amber : mint, 'inline-png');
    },

    async 'legacy-drawing'(ui) {
        const legacy = '<?xml version="1.0" encoding="UTF-8"?>\n' +
            '<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">\n' +
            svg(36, 18, colorField);
        await ui.open(ui.transfer('old-artwork.svg', legacy));
        expect(ui.source.value === legacy, 'sync');
        await ui.picture('old-artwork.png', 36, 18, () => mint);

        // Lose access to the native image URL and exercise the local fallback.
        // A different size and color make a stale preview observable.
        const api = ui.win.URL, original = api.createObjectURL;
        let revoked = false;
        try {
            api.createObjectURL = function (blob) {
                const url = original.call(this, blob);
                if (!revoked && blob.type.startsWith('image/svg+xml')) {
                    api.revokeObjectURL(url);
                    revoked = true;
                }
                return url;
            };
            await ui.open(ui.transfer('new-card.svg', svg(12, 8, '<rect width="12" height="8" fill="#d87109"/>')));
        } finally {
            api.createObjectURL = original;
        }
        expect(revoked, 'events');
        await ui.picture('new-card.png', 12, 8, () => amber);
    },

    async 'drop-zone'(ui) {
        const location = ui.doc.location.href;
        await ui.drop(ui.transfer('canvas.svg', stencil));
        await ui.picture('canvas.png', 64, 64, stencilPixel(64));
        expect(ui.drag(ui.doc.querySelector('h1'), 'drop', ui.transfer('other.svg', svg(8, 4, colorField))), 'events');
        const note = new ui.win.DataTransfer();
        note.setData('text/plain', 'A text selection');
        expect(!ui.drag(ui.area, 'dragover', note) && !ui.area.classList.contains('is-drop-target'), 'events');
        await ui.picture('canvas.png', 64, 64, stencilPixel(64));
        expect(ui.source.value === stencil && ui.doc.location.href === location, 'navigation');
    },

    async 'raster-input'(ui) {
        const png = await new Promise(resolve => tinyPng().toBlob(resolve, 'image/png'));
        await ui.open(ui.transfer('swatch.png', png, 'image/png'));
        expect(!ui.source.value, 'sync');
        await ui.picture('swatch.png', 1, 1, () => amber);
    },

    async 'empty-workspace'(ui) {
        await ui.paste(stencil);
        expect(ui.el('exampleSvg').hidden && ui.source.value === stencil, 'selection');
        await ui.setWidth(128);
        await ui.update(() => ui.paper.click());
        await ui.picture('icon.png', 128, 128, stencilPixel(128, true));
        await ui.open(ui.transfer('named.svg', stencil));
        await ui.picture('named.png', 128, 128, stencilPixel(128, true));
        await ui.update(() => ui.el('clearSvg').click());
        ui.empty();
        expect(ui.doc.activeElement === ui.el('exampleSvg'), 'controls');
        await ui.paste(stencil);
        await ui.picture('icon.png', 64, 64, stencilPixel(64));
    },

    async 'pixel-limits'(ui) {
        await loadSample(ui);
        await ui.setWidth(128);
        await sample(ui, 128);
        await ui.open(ui.transfer('wash.svg', svg(28, 28, colorField)));
        await ui.picture('wash.png', 128, 128, () => mint);
        await ui.setWidth(1);
        await ui.picture('wash.png', 1, 1, () => mint);
        for (const width of [4097, 0, 1.5]) await invalidWidth(ui, width, 1, 1);
        await ui.setWidth('');
        await ui.picture('wash.png', 28, 28, () => mint);
        await ui.open(ui.transfer('line.svg', svg(256, 1, colorField)));
        await ui.setWidth(4096);
        await ui.picture('line.png', 4096, 16, () => mint);
    },

    async 'focus-cycle'(ui) {
        // An untrusted keydown has no default action. Dispatch the native
        // button's keyboard-style click only after an uncancelled Enter.
        const button = ui.el('exampleSvg');
        button.focus();
        expect(ui.doc.activeElement === button && button.matches('button:enabled') && button.tabIndex >= 0, 'controls');
        const enter = type => new ui.win.KeyboardEvent(type, { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true });
        expect(button.dispatchEvent(enter('keydown')), 'events');
        await ui.update(() => button.click());
        ui.doc.activeElement.dispatchEvent(enter('keyup'));
        expect(ui.doc.activeElement === ui.el('clearSvg'), 'selection');
        await sample(ui);
        await ui.update(() => ui.el('clearSvg').click());
        expect(ui.doc.activeElement === button, 'selection');
        ui.empty();
    }
};
