import { pages, cases } from './plan.js';
import { check, controls, openPage, until, startup, delay, copyTest, projectTest } from './entry.js';

const screen = document.querySelector('iframe');
const rendered = node => node.ownerDocument.defaultView.getComputedStyle(node);
const near = (x,y) => Math.abs(x-y)<0.035;

function validateMotion(node, {name, timing, repeat}) {
    const animation = node.getAnimations().find(a => a.animationName === name);
    check(animation && rendered(node).animationTimingFunction === timing, 'css');
    const params = animation.effect.getTiming();
    check(params.delay === 0 && params.duration === 400 && params.fill === 'both' &&
        params.iterations === (repeat ? Infinity : 1), 'bounds');
    animation.pause();
    for (const t of [0,200,600]) {
        animation.currentTime = t;
        const css = rendered(node);
        const done = !repeat && t > 400;
        const phase = done ? 1 : t === 0 ? 0 : timing === 'linear' ? .5 : .68464;
        const high = t > 0 && !done;
        const matrix = new DOMMatrix(css.transform === 'none' ? undefined : css.transform);
        const alpha = ['reveal','slide-up','zoom-in'].includes(name) ? phase : 1;
        const height = name === 'slide-up' ? 36*(1-phase) : name === 'bounce' && high ? -30 : 0;
        const factor = name === 'pulse' && high ? 1.16 : name === 'zoom-in' ? .6 + phase*.4 : 1;
        const angle = name === 'spin' ? phase*2*Math.PI : 0;
        check(near(Number(css.opacity),alpha) && near(matrix.f,height) && near(matrix.e,0) &&
            near(matrix.a,factor*Math.cos(angle)) && near(matrix.d,matrix.a) && near(matrix.b,Math.sin(angle)), 'preview');
    }
}

function applyOutput(ui,name) {
    const host = ui.doc.createElement('div');
    ui.doc.body.append(host);
    const shadow = host.attachShadow({mode:'open'});
    const sheet = ui.doc.createElement('style');
    sheet.textContent = ui.output();
    const demo = ui.doc.createElement('span');
    demo.className = name;
    demo.textContent = 'Try our sample';
    demo.style.display = 'inline-block';
    shadow.append(sheet,demo);
    return {host,demo,sheet};
}
function motion(ui, item) {
    const {get, doc, choose, set, toggle} = ui;
    get('Reset').click();
    set('Easing',item.timing);
    if (item.repeat) toggle();
    choose(item.name);
    get('Replay').click();
    const pressed = doc.querySelectorAll('[data-effect][aria-pressed=true]');
    check(pressed.length === 1 && pressed[0].dataset.effect === item.name,'controls');
    const {host,demo,sheet} = applyOutput(ui,item.name);
    try {
        const rules = [...sheet.sheet.cssRules[0].cssRules];
        const names = new Set(rules.flatMap(rule => Array.from(rule.style)));
        check([...names].every(key => ['transform','opacity'].includes(key)) && rules.length >= 2, 'css');
        validateMotion(demo,item);
        validateMotion(get('Preview'),item);
    } finally { host.remove(); }
}

async function transport({get, set, sample, output, choose}) {
    set('Duration',5000);
    get('Replay').click();
    const css = output();
    const player = sample();
    await until(() => player.currentTime >= 450, 'preview');
    get('Pause').click();
    const stopped = player.currentTime;
    await player.ready;
    await delay(110);
    check(player.playState === 'paused' && near(player.currentTime,stopped) &&
        +get('Seek').value === Math.round(stopped / 50), 'sync');
    get('Pause').click();
    await until(() => player.playState === 'running' && player.currentTime > stopped, 'controls');
    get('Replay').click();
    check(sample() !== player && sample().currentTime < stopped,'sync');
    set('Seek',50);
    await sample().ready;
    check(sample().playState === 'paused' && Math.abs(sample().currentTime - 2500)<5 && output() === css,'sync');
    // Switching away from a frozen motion must release its transform and opacity.
    const preview = get('Preview');
    set('Easing', 'linear');
    choose('slide-up');
    set('Seek', 50);
    await sample().ready;
    const slide = rendered(preview);
    check(near(+slide.opacity,.5) && near(new DOMMatrix(slide.transform).f,18), 'preview');
    const playing = () => [get('Duration').value,get('Delay').value,get('Easing').value,get('Loop').checked].join('/');
    const timing = playing();
    choose('spin');
    set('Seek', 50);
    await sample().ready;
    const turn = rendered(preview);
    const half = new DOMMatrix(turn.transform);
    check(preview.getAnimations().length === 1 && sample().animationName === 'spin' &&
        near(+turn.opacity,1) && near(half.a,-1) && near(half.f,0), 'preview');
    check(playing() === timing && output().includes('spin 5000ms linear 0ms 1 both'), 'sync');
    choose('slide-up');
    set('Seek', 50);
    await sample().ready;
    check(playing() === timing && sample().animationName === 'slide-up' &&
        output().includes('slide-up 5000ms linear 0ms 1 both') && near(+rendered(preview).opacity,.5),'recovery');
    get('Replay').click();
    check(preview.getAnimations().length === 1 && sample().playState === 'running', 'controls');
}

async function layout({doc,get,choose,output}) {
    await doc.fonts.ready;
    const defaults = output();
    for (const [w,h] of [[320,540],[390,844],[844,390],[860,900],[861,900],[1280,840]]) {
        screen.width = w;
        screen.height = h;
        await delay(60);
        const root = doc.documentElement;
        check(root.scrollWidth <= root.clientWidth + 1,'overflow');
        for (const field of get('Workbench').querySelectorAll('button,input,select')) {
            const control = field.type === 'checkbox' ? field.labels[0] : field;
            const rect = control.getBoundingClientRect();
            check(rect.width>=44 && rect.height>=44 && rect.left>=-1 && rect.right<=root.clientWidth+1,'layout');
        }
        choose('pulse');
        check(output().includes('@keyframes pulse'),'controls');
        get('Reset').click();
        check(output() === defaults,'reset');
    }
}

// Switch the conditional branches of both existing stylesheets. Check the
// original preference query before driving it with the frame width.
async function quiet(ui) {
    ui.get('Reset').click();
    ui.toggle();
    const {demo,sheet,host} = applyOutput(ui,'reveal');
    const preview = ui.get('Preview');
    const live = Array.from(ui.doc.querySelectorAll('style')).find(item => item.textContent.includes('@keyframes reveal'));
    try {
        for (const style of [live,sheet]) {
            const rule = [...style.sheet.cssRules].find(r => r.media?.mediaText === '(prefers-reduced-motion: reduce)');
            check(rule && rule.cssRules.length,'css');
            rule.media.mediaText = '(max-width: 340px)';
        }
        screen.width = 320;
        await until(() => !ui.get('Reduced').hidden && ui.get('Pause').disabled && ui.get('Replay').disabled, 'controls');
        for (const element of [demo,preview]) {
            check(rendered(element).animationName === 'none' && rendered(element).opacity === '1' && !element.getAnimations().length, 'preview');
        }
        screen.width = 390;
        await until(() => !ui.get('Replay').disabled && ui.get('Reduced').hidden, 'controls');
        ui.get('Replay').click();
        for (const element of [demo,preview]) {
            check(rendered(element).animationIterationCount === 'infinite' && rendered(element).animationName === 'reveal','preview');
        }
    } finally { host.remove(); screen.width = 390; }
}

async function language({doc,get,set,choose,toggle,output}) {
    choose('bounce');
    set('Delay',200);
    set('Easing','ease-in');
    set('Duration',1600);
    toggle();
    const before = output();
    screen.width = 320;
    for (const code of ['de','ar','it','ru','en']) {
        const option = '.language-option[data-lang="'+code+'"]';
        await until(() => doc.querySelector('button'+option), 'language');
        const trigger = [...doc.querySelectorAll('.language-selector-btn')].find(node => node.offsetWidth);
        trigger.click();
        const target = doc.querySelector('.language-selector.open '+option);
        check(target, 'language');
        target.click();
        await until(() => doc.documentElement.lang === code && doc.querySelector('button'+option), 'language');
        check(get('Easing').value==='ease-in' && get('Duration').value==='1600' &&
            before.includes('bounce 1600ms ease-in 200ms infinite both') &&
            doc === screen.contentDocument && output() === before && get('Delay').value === '200' &&
            get('Loop').checked && doc.querySelector('[data-effect="bounce"]').getAttribute('aria-pressed')==='true','sync');
        await doc.fonts.ready;
        if (code === 'it' || code === 'ru') {
            for (const span of doc.querySelectorAll('[data-effect] span,#animReplay span')) {
                const text = span.firstChild;
                check(text && text.nodeType === 3,'labels');
                for (const word of text.data.matchAll(/[a-zA-ZÀ-ÿА-Яа-яЁё]+/g)) {
                    const range = doc.createRange();
                    range.setStart(text,word.index);
                    range.setEnd(text,word.index+word[0].length);
                    const bounds = range.getBoundingClientRect();
                    const button = span.closest('button').getBoundingClientRect();
                    const line = parseFloat(rendered(span).lineHeight);
                    check(bounds.width>0 && bounds.height<line*1.6 &&
                        bounds.left>=button.left-1 && bounds.right<=button.right+1,'wrapping');
                }
            }
        }
        const bundle = await (await fetch('/strings/translated/pages/tools/css-animation-generator/'+code+'.json')).json();
        check(doc.querySelector('[data-i18n="ANIM_Q5"]').textContent === bundle.strings.ANIM_Q5,'translation');
    }
    for (const page of pages.filter(item => !item.embeddedScripts)) {
        const localized = await openPage(screen,page.path);
        const bundle = await (await fetch('/strings/translated/pages/tools/css-animation-generator/'+(page.locale || 'en')+'.json')).json();
        for (let k = 1; k <= 5; k++) {
            const heading = localized.querySelector('[data-i18n="ANIM_Q'+k+'"]');
            const item = heading.closest('details');
            if (!item.open) heading.click();
            check(heading.textContent === bundle.strings['ANIM_Q'+k] && item.open &&
                item.querySelector('p').textContent === bundle.strings['ANIM_A'+k], 'translation');
        }
    }
}

async function privacy({win, doc, get, set, choose, output}) {
    const raw = new DOMParser().parseFromString(await (await fetch(pages[0].path)).text(),'text/html');
    for (const content of [raw,doc]) {
        const mask = '[data-clarity-mask="true"]';
        for (const field of ['Easing','Preview','Loop','Seek','Clock','Css','Delay','DelayValue','Duration','DurationValue','Curve']) {
            check(content.getElementById('anim'+field).closest(mask),'labels');
        }
        for (const element of content.querySelectorAll('#animWorkbench :is(button,label)')) {
            check(!element.closest(mask),'labels');
        }
    }
    const calls = [];
    let clip;
    win.gtag = (...args) => calls.push(args);
    Object.defineProperty(win.navigator,'clipboard',{configurable:true,value:{async writeText(t){clip=t;}}});
    choose('zoom-in');
    set('Delay',3000);
    get('Copy').click();
    await until(() => calls.some(([type,action]) => type === 'event' && action === 'tool_success'),'events');
    check(clip === output() && clip.includes('3000ms') && !/@keyframes|zoom-in|3000|ease-out/.test(JSON.stringify(calls)),'events');
}

async function execute(item) {
    if (item.id === 'boot') return startup(screen);
    if (item.id === 'quiet') return quiet(controls(screen.contentDocument));
    if (item.name) return motion(controls(screen.contentDocument),item);
    screen.width = 1024;
    screen.height = 820;
    const ui = controls(await openPage(screen));
    const {get,set,output,choose,toggle} = ui;
    switch (item.id) {
        case 'scale':
            for (const [ms,start] of [[100,3000],[5000,0],[4900,100],[5000,2900]]) {
                set('Duration',ms);
                set('Delay',start);
                const info = ui.sample().effect.getTiming();
                check(info.duration === ms && info.delay === start && output().includes(ms+'ms ease-out '+start+'ms'), 'bounds');
            }
            break;
        case 'curves':
            for (const value of ['ease-in-out','ease-in','linear','ease','ease-out']) {
                set('Easing',value);
                check(output().includes('400ms '+value+' 0ms') && rendered(get('Preview')).animationTimingFunction === value,'sync');
            }
            break;
        case 'restore': {
            const initial = output();
            toggle();
            choose('pulse');
            set('Duration',100);
            set('Delay',3000);
            set('Easing','ease-in-out');
            check(output().includes('pulse 100ms ease-in-out 3000ms infinite both'),'controls');
            get('Reset').click();
            check(get('Duration').value==='400' && get('Delay').value==='0' && !get('Loop').checked &&
                get('Easing').value==='ease-out' && output()===initial && initial.includes('reveal 400ms ease-out 0ms 1 both') &&
                ui.doc.querySelector('[data-effect="reveal"]').getAttribute('aria-pressed')==='true','reset');
            break;
        }
        case 'clock': return transport(ui);
        case 'dimensions': return layout(ui);
        case 'switch': return language(ui);
        case 'denied': case 'missing': case 'overlap': return copyTest(ui,item.id);
        case 'project': case 'closed': return projectTest(ui,item.id === 'closed');
        case 'telemetry': return privacy(ui);
        default: throw Error('browser');
    }
}

const results = [];
for (const item of cases) {
    let status = 'pass';
    try { await execute(item); }
    catch (error) { status = error.message; }
    results.push({id:item.id,status});
}
await fetch('/done', {method:'POST', body:JSON.stringify(results)});
