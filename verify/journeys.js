import { entry } from './entry.js';
import { pages } from './plan.js';
import { changeLanguage, openPage } from './locales.js';
import { expect, pause, until, sweep } from './controls.js';

const result = (ui, text) => expect(ui.output.value === text, 'preview');
function use(ui, entry, from, to, after) {
    ui.edit(ui.source, entry);
    ui.terms(from, to);
    result(ui, after);
}
const starter = 'Studio A\nStudio B\nStudio C\nGallery\nWorkshop';

export const journeys = {
    async starter(ui) {
        ui.get('replaceExample').click();
        result(ui,starter);
        ui.once.click();
        expect(ui.source.value === starter.replaceAll('\n',',') && ui.find.value === ',' &&
            ui.value.value === '\n' && !ui.exact.checked, 'sync');
        result(ui,'Studio A\nStudio B,Studio C,Gallery,Workshop');
        ui.clear.click();
        ui.empty();
        expect(ui.doc.activeElement === ui.source, 'controls');
    },
    async punctuation(ui) {
        for (const test of [['bbbbb','bb','!','!!b'], ['[x].[x]','[x]','$&','$&.$&'],
            ['🚤Łódź, łódź','łódź','Port','🚤Port, Port'], ['\\n\n','\\n','!','!\n'],
            ['a\tb\nX','\tb\n',':','a:X']]) use(ui,...test);
        await ui.both('a:X');
    },
    async separators(ui) {
        ui.pick('blue\r\nlight wind\r\nbay');
        await until(() => ui.source.value === 'blue\nlight wind\nbay','selection');
        ui.get('findBreak').click();
        expect(!ui.get('findTextHint').hidden && ui.find.value === '\n','controls');
        ui.edit(ui.value, ', ');
        result(ui,'blue, light wind, bay');
        ui.terms('light wind','new day');
        ui.value.setSelectionRange(3,4);
        ui.get('replaceBreak').click();
        result(ui,'blue\nnew\nday\nbay');
        await ui.saved('blue\r\nnew\r\nday\r\nbay','tide.log_replaced.txt');
    },
    async erase(ui) {
        use(ui,'bbb','b','','');
        expect(ui.copy.disabled && !ui.download.disabled,'controls');
        await ui.saved('');
        ui.terms('a','c');
        expect(ui.status().includes('No matches') && ui.download.disabled,'labels');
        ui.terms('b','b');
        expect(ui.status().includes('unchanged') && ui.download.disabled,'labels');
        ui.terms('', 'a');
        result(ui,'');
    },
    async languages(ui) {
        ui.pick('Port port port');
        await until(() => ui.source.value === 'Port port port','selection');
        ui.terms('port','pier');
        ui.exact.click();
        ui.once.click();
        for (const lang of ['hi','es']) {
            await changeLanguage(ui,lang);
            expect(ui.source.value === 'Port port port' && ui.find.value === 'port' && ui.value.value === 'pier' &&
                ui.exact.checked && ui.once.checked,'sync');
            result(ui,'Port pier port');
            await ui.both('Port pier port','tide.log_replaced.txt');
        }
        ui.clear.click();
        ui.empty();
    },
    async race(ui) {
        const base = ui.win.File.prototype.arrayBuffer;
        let resume;
        ui.win.File.prototype.arrayBuffer = async function () {
            if (this.name === 'later.txt') await new Promise(resolve => { resume = resolve; });
            return base.call(this);
        };
        for (const choice of ['edit','file','clear']) {
            use(ui,'bay','bay','town','town');
            resume = null;
            ui.pick('bay bay','later.txt');
            await until(() => resume,'selection');
            expect(ui.download.disabled && ui.copy.disabled,'controls');
            if (choice === 'clear') ui.clear.click();
            else if (choice === 'file') ui.pick('new bay','new.txt');
            else ui.edit(ui.source,'new bay');
            resume();
            await until(() => choice === 'clear' || ui.output.value === 'new town','sync');
            await pause(50);
            if (choice === 'clear') ui.empty();
            else {
                expect(ui.source.value === 'new bay','sync');
                await ui.saved('new town',choice === 'file' ? 'new_replaced.txt' : undefined);
                ui.clear.click();
            }
        }
    },
    async invalid(ui) {
        ui.pick('dock:bay');
        await until(() => ui.source.value === 'dock:bay','selection');
        ui.terms(':','/');
        for (const sample of ['', 'A\0B', new Uint8Array([194])]) {
            ui.pick(sample, 'failed.txt');
            await until(() => ui.status().includes(sample === '' ? 'empty' : 'UTF-8'),'recovery');
            result(ui,'dock/bay');
            expect(ui.source.value === 'dock:bay', 'sync');
            await ui.saved('dock/bay','tide.log_replaced.txt');
        }
    },
    async size(ui) {
        const full = 'ø'.repeat(524288);
        ui.pick(full);
        await until(() => ui.source.value === full,'selection');
        ui.pick(full + 'a');
        expect(ui.status().includes('1 MiB') && ui.source.value === full,'recovery');
    },
    async answers(ui) {
        use(ui,'Red bus, red bike','red','blue','blue bus, blue bike');
        ui.once.click();
        result(ui,'blue bus, red bike');
        use(ui,'AB-12','-','','AB12');
        for (const code of ['en','ml']) {
            if (code === 'ml') await changeLanguage(ui,code);
            const entries = section => [...ui.doc.querySelectorAll('.tool-' + section + ' details')];
            const toggle = section => ui.doc.querySelector('.tool-' + section + ' .tool-accordion-toggle').click();
            const questions = entries('faq');
            expect(questions.length === 6 && questions.every(q => q.querySelector('summary').textContent.trim() &&
                q.querySelector('p').textContent.trim()),'labels');
            questions[0].querySelector('summary').click();
            toggle('guide');
            expect(questions.filter(q => q.open).length === 1 && entries('guide').filter(q => q.open).length === 4,'events');
            toggle('guide');
            toggle('faq');
            expect(questions.every(q => q.open),'events');
            toggle('faq');
            expect(questions.every(q => !q.open) && entries('guide').every(q => !q.open),'events');
        }
    },
    async retry(ui) {
        use(ui,'April','April','May','May');
        ui.clipboard(async () => { throw Error('denied'); });
        ui.doc.execCommand = () => false;
        ui.copy.click();
        await until(() => ui.status().includes('blocked'), 'copy');
        result(ui,'May');
        const create = ui.win.URL.createObjectURL;
        ui.win.URL.createObjectURL = () => { throw Error('blocked'); };
        try { ui.download.click(); }
        finally { ui.win.URL.createObjectURL = create; }
        expect(ui.status().includes('could not start'),'recovery');
        result(ui,'May');
        ui.clipboard();
        await ui.both('May');
    },
    async capacity(ui) {
        ui.enter('a'.repeat(5000));
        ui.terms('a', 'z'.repeat(900));
        expect(ui.status().includes('too large') && ui.download.disabled && ui.copy.disabled,'recovery');
        ui.once.click();
        result(ui,'z'.repeat(900) + 'a'.repeat(4999));
        const word = '🚲'.repeat(4096);
        ui.edit(ui.source,word);
        ui.terms(word + 'a','ok');
        expect(ui.status().includes('shorter') && ui.download.disabled,'recovery');
        ui.terms(word, 'ok');
        result(ui,'ok');
        await ui.saved('ok');
    },
    async drag(ui) {
        use(ui,'Oak street','Oak','Main','Main street');
        expect(!ui.drop(['a'],ui.doc.querySelector('h1')) && ui.drop([]),'events');
        expect(!ui.drop(['a','b'],ui.find) && ui.status().includes('one file'),'recovery');
        result(ui,'Main street');
        expect(ui.source.value === 'Oak street','sync');
    },
    async labels(ui,checkpoint) {
        for (const page of pages) {
            if (page.lang !== 'en') ui = await openPage(ui.frame,page);
            ui.get('replaceExample').click();
            await ui.doc.fonts.ready;
            result(ui,starter);
            for (const size of [320,720,721,844,1280]) {
                ui.frame.width = size;
                ui.frame.height = size === 844 ? 390 : 800;
                await pause(45);
                const width = ui.doc.documentElement.clientWidth;
                expect(width > 290 && ui.doc.documentElement.scrollWidth <= width+1,'layout');
                for (const target of ui.doc.querySelectorAll('.replace-panel :is(button,.tool-checkbox-label,.tool-file-action)')) {
                    if (!target.hidden) expect(Math.min(target.offsetHeight,target.offsetWidth) >= 44,'controls');
                }
                for (const [a,b] of [[ui.source,ui.output],[ui.find,ui.value]]) {
                    const gap = b.getBoundingClientRect().top - a.getBoundingClientRect().top;
                    expect(ui.win.matchMedia('(min-width: 721px)').matches ? Math.abs(gap)<1.1 : gap>30,'alignment');
                }
            }
            checkpoint();
        }
    },
    async bidi(ui) {
        use(ui,'ليل نهار ليل','ليل','صباح','صباح نهار صباح');
        await changeLanguage(ui,'ar');
        expect(ui.doc.documentElement.dir === 'rtl', 'language');
        await ui.both('صباح نهار صباح');
    },
    async snippet(ui) {
        use(ui,'<b>A,B</b>,"C,D"',',','|','<b>A|B</b>|"C|D"');
        expect(!ui.doc.querySelector('.replace-panel b'),'preview');
        await ui.saved('<b>A|B</b>|"C|D"');
    },
    async local(ui) {
        const before = ui.win.performance.getEntriesByType('resource').length;
        const deny = () => { throw Error('offline'); };
        ui.win.fetch = deny;
        ui.win.XMLHttpRequest.prototype.send = deny;
        ui.pick('low high');
        await until(() => ui.source.value === 'low high','selection');
        ui.terms('high','low');
        result(ui,'low low');
        await ui.both('low low','tide.log_replaced.txt');
        expect(ui.win.performance.getEntriesByType('resource').slice(before).every(r =>
            !['fetch','xmlhttprequest','beacon'].includes(r.initiatorType)),'events');
    }
};


// Visit only the first part of the published form. No module has started yet.
// The last edit may intentionally leave an empty draft.
async function immediateInput(page, filename) {
    const response = await fetch(page.path);
    if (!response.ok) throw Error('initial');
    const raw = (await response.text()).split(/<main\b/i).at(1);
    const file = /<input\b[^>]*\btype="file"[^>]*>/i.exec(raw);
    const draft = /<textarea\b(?![^>]*\breadonly\b)[^>]*>[\s\S]*?<\/textarea>/i.exec(raw);
    if (!draft || !file) throw Error('controls');
    const last = token => token.index + token[0].length;
    const fragment = raw.slice(Math.min(draft.index, file.index), Math.max(last(draft), last(file)));
    if (/<(?:img|iframe|object|embed|link)\b|<script[^>]*\bsrc=/i.test(fragment)) throw Error('initial');
    const target = document.createElement('iframe');
    target.hidden = true;
    document.body.append(target);
    try {
        const d = target.contentDocument, w = target.contentWindow;
        d.open();
        d.write('<!doctype html><body>' + fragment);
        const box = d.querySelector('textarea:not([readonly])');
        const open = d.querySelector('input[type=file]');
        const pick = name => {
            const selection = new w.DataTransfer();
            selection.items.add(new w.File(['Orange'], name));
            open.files = selection.files;
            open.dispatchEvent(new w.Event('change', { bubbles: true }));
            if (open.files[0]?.name !== name) throw Error('selection');
        };
        box.value = 'Apple';
        for (const value of ['Pear', '']) {
            pick(filename);
            box.value = value;
            box.dispatchEvent(new w.Event('input', { bubbles: true }));
            if (open.files.length || box.value !== value) throw Error('selection');
        }
        pick(filename);
        d.close();
    } finally {
        target.remove();
    }
}



let sample;
export async function run(frame, item) {
    const visit = new AbortController();
    const deadline = setTimeout(() => visit.abort(), 30000);
    try {
        if (item.action === 'typing') {
            for (const route of pages) await immediateInput(route, 'draft.txt');
        }
        if (item.slot !== undefined) return await entry(frame, item, visit.signal, {});
        if (item.action === 'sample') {
            sample ??= await openPage(frame, pages[0]);
            sample.empty();
            await sweep(sample, item);
            sample.clear.click();
            sample.empty();
            return;
        }
        sample = undefined;
        const ui = await openPage(frame, pages[0]);
        await journeys[item.action](ui, () => visit.signal.throwIfAborted());
    } finally {
        clearTimeout(deadline);
        visit.abort();
    }
}
