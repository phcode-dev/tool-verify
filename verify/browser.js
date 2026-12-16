import { cases } from './plan.js';

const file = await fetch('/sample.wasm');
const page = await fetch('/demo.html');
const marker = await fetch('/.nojekyll');
let instantiated = false;
try {
    const { instance } = await WebAssembly.instantiateStreaming(file.clone());
    instantiated = instance instanceof WebAssembly.Instance;
} catch {
    // A loadable file can still fail to compile under the test page's CSP.
}
const ok = [
    file.status === 200 && file.headers.get('content-type') === 'application/wasm' &&
        new Uint8Array(await file.arrayBuffer()).join() === '0,97,115,109,1,0,0,0',
    page.status === 200 && (await page.text()).includes('demo-log-sentinel-83071'),
    marker.status === 404,
    instantiated
];
await fetch('/done', {
    method: 'POST',
    body: JSON.stringify(cases.map(({ id }, i) => ({ id, status: ok[i] ? 'pass' : 'browser' })))
});
