import { pages,cases } from './plan.js';
const frame = document.querySelector('iframe');
async function check(id) {
    if (id === 'module-graph') {
        await new Promise(resolve => {
            frame.onload = resolve;
            frame.src = pages[2].path;
        });
        const end = Date.now() + 10000;
        while (frame.contentDocument.querySelector('output')?.value !== '42') {
            if (Date.now() > end) throw Error('timeout');
            await new Promise(resolve => setTimeout(resolve, 40));
        }
        const script = await fetch('/assets/module-check.js');
        const permission = script.headers.get('content-security-policy').split(';')
            .find(value => value.trim().startsWith('worker-src'));
        if (permission.trim() !== 'worker-src ' + location.origin + '/assets/add.js ' +
            location.origin + '/assets/scale.js') throw Error('layer');
        return;
    }
    if (id === 'generated-document') {
        const response = await fetch('/sample.docx');
        const bytes = new Uint8Array(await response.arrayBuffer());
        if (response.status !== 200 || bytes[0] !== 80 || bytes[1] !== 75 ||
            !new TextDecoder().decode(bytes).includes('North pier')) throw Error('preview');
        return;
    }
    if (id === 'picture-requests') {
        const counts = async () => (await (await fetch('/counts')).json()).join(',');
        if (await counts() !== '0,0,0,0') throw Error('initial');
        const picture = await fetch('/media-blue.png');
        const other = await fetch('/media-note.png');
        if (new Uint8Array(await picture.arrayBuffer())[0] !== 137 ||
            !(await other.text()).startsWith('<title>') || await counts() !== '1,1,0,0') throw Error('preview');
        if ((await fetch('/missing-image.png')).status !== 404 || await counts() !== '1,1,0,0') throw Error('events');
        return;
    }
    if (id === 'runner-scope') {
        for (const path of ['/browser.js','/plan.js',pages[1].path,pages[0].path]) {
            const response = await fetch(path);
            const value = response.headers.get('content-security-policy');
            if (!response.ok || !value?.includes("connect-src 'self'; frame-src 'self'; form-action 'none'; worker-src 'none'")) throw Error('layer');
            const scripts = value.split(';').find(v => v.trim().startsWith('script-src '));
            if (!scripts || scripts.includes('https:') || scripts.includes('http:') ||
                scripts.includes(' data:') !== (path === pages[0].path)) throw Error('layer');
        }
        return;
    }
    const allow = id === 'isolated-preview';
    const page = pages[allow ? 0 : 1];
    await new Promise((ok,fail) => {
        frame.onload = ok;
        frame.onerror = () => fail(Error('navigation'));
        frame.src = page.path;
    });
    const doc = frame.contentDocument;
    if (doc.location.pathname !== page.path || !doc.querySelector('h1')) throw Error('navigation');
    const result = await new Promise((ok,fail) => {
        const inner = doc.createElement('iframe');
        function stop() {
            clearTimeout(clock);
            doc.defaultView.removeEventListener('message', receive);
        }
        function receive(e) {
            if (e.source !== inner.contentWindow || e.origin !== 'null') return;
            stop();
            ok(e.data);
        }
        const clock = setTimeout(() => { stop(); fail(Error('timeout')); }, 4000);
        doc.defaultView.addEventListener('message',receive);
        inner.setAttribute('sandbox','allow-scripts');
        inner.srcdoc = '<script src="data:text/javascript,window.verified%3D41%2B1"></script>' +
            '<script>parent.postMessage(window.verified || 0,"*")</script>';
        doc.body.appendChild(inner);
    });
    if (result !== (allow ? 42 : 0)) throw Error('preview');
}
const rows = [];
for (const {id} of cases) {
    try { await check(id); rows.push({id,status:'pass'}); }
    catch { rows.push({id,status:'preview'}); }
}
await fetch('/done', { method:'POST',body:JSON.stringify(rows) });
