import { createServer } from 'node:http';
import { once } from 'node:events';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFileSync, readdirSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { browserMatches, evidence } from './results.mjs';
import { launchIOS } from './ios.mjs';
import { launchAndroid } from './android.mjs';
import { checkSnapshot } from './snapshot.mjs';
import { sampleWord } from './sample.mjs';
import { cases, pages } from './plan.js';

const exec = promisify(execFile);
const engine = process.argv[2];
const root = fileURLToPath(new URL('../site/', import.meta.url));
const files = new Map();
const types = { '.gz':'application/octet-stream', '.docx':'application/vnd.openxmlformats-officedocument.wordprocessingml.document', '.html':'text/html; charset=utf-8', '.js':'text/javascript', '.json':'application/json',
    '.wasm':'application/wasm', '.css':'text/css', '.png':'image/png', '.webp':'image/webp', '.svg':'image/svg+xml', '.woff':'font/woff', '.woff2':'font/woff2', '.ttf':'font/ttf' };
for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (entry.isDirectory()) continue;
    const file = resolve(entry.parentPath, entry.name);
    const key = '/' + file.slice(root.length).replaceAll('\\', '/');
    if (!entry.isFile() || (key !== '/.nojekyll' && !types[extname(entry.name)])) throw Error('unexpected-site-file');
    files.set(key, readFileSync(file));
}
if (files.get('/.nojekyll')?.length !== 0) throw Error('missing-or-invalid-publishing-marker');
checkSnapshot(files);
files.delete('/.nojekyll'); // Include the marker in the digest and keep it off the HTTP server.
if (!pages.length || pages.some(page => !files.has(page.path))) throw Error('missing-page');
files.set('/sample.docx', sampleWord());
// Only synthetic responses can be used as linked pictures. Count visits to
// these known paths without recording arbitrary URLs, headers or content.
const blue = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAMAAAACCAIAAAASFvFNAAAAEElEQVR4nGNQrjgMQQxwFgBOXAg1Lpb1IQAAAABJRU5ErkJggg==', 'base64');
const visits = [0, 0, 0, 0];
const requests = ['/media-blue.png', '/media-note.png', '/media-path.png', '/media-link'];
for (const name of ['entry.js', 'browser.js', 'plan.js']) files.set('/' + name, readFileSync(new URL(name, import.meta.url)));
const driver = '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<style>body{margin:0}iframe{border:0;display:block}</style><iframe height="960"></iframe><script type="module" src="/browser.js"></script>';
let origin, timer, browser;
let complete;
let testing = false;
let reported = 0;
const report = new Promise(resolve => { complete = resolve; });
// Hold the first response for each configured resource independently. No
// response is rewritten. A test must observe a pending request before release.
const delays = (pages[0].delays ?? [pages[0].module]).map(path => ({
    path, ...Promise.withResolvers(), pending: false, released: false
}));
const server = createServer(async (req, res) => {
    if (req.headers.host !== new URL(origin).host) return res.writeHead(403).end();
    const path = new URL(req.url, origin).pathname;
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Security-Policy', "default-src 'self' data: blob:; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-src 'self'; form-action 'none'; worker-src 'self'");
    if (req.method === 'POST' && path === '/done' && req.headers.origin === origin && engine !== 'serve') {
        const agent = req.headers['user-agent'] || '';
        let body = '';
        try {
            for await (const chunk of req) {
                body += chunk;
                if (body.length > Math.max(16384, cases.length * 180)) throw Error();
            }
            complete({ agent, rows: JSON.parse(body) });
            return res.writeHead(204).end();
        } catch { return res.writeHead(400).end(); }
    }
    if (req.method !== 'GET') return res.writeHead(405).end();
    if (path === '/') return res.writeHead(302, { location: pages[0].path }).end();
    if (path === '/startup' && engine === 'android') {
        return res.writeHead(200, { 'content-type': 'text/html' })
            .end('<meta charset="utf-8"><script>location.replace("/check")</script>');
    }
    if (path === '/check') {
        if (engine === 'ios' && testing) {
            console.log('Rejected a second simulator visit.');
            return res.writeHead(409).end();
        }
        testing = true;
        return res.writeHead(200, { 'content-type':'text/html' }).end(driver);
    }
    if (testing && engine !== 'serve') {
        // Accept bounded case counts, never log browser text or payloads.
        const count = Number(/^\/progress\/(\d{1,6})$/.exec(path)?.[1]);
        if (Number.isInteger(count) && count > 0 && count <= cases.length) {
            if (count > reported && (engine === 'android' || engine === 'ios')) {
                reported = count;
                console.log('Completed checks ' + count + '/' + cases.length);
            }
            return res.writeHead(204).end();
        }
        const image = requests.indexOf(path);
        if (image >= 0) {
            visits[image]++;
            const type = image === 0 ? 'application/octet-stream' : 'image/png';
            return res.writeHead(200, { 'content-type':type }).end(image === 0 ? blue : '<title>Note</title>');
        }
        if (path === '/counts') return res.writeHead(200, { 'content-type':'application/json' }).end(JSON.stringify(visits));
        const command = /^\/(waiting|resume)(?:\/(\d+))?$/.exec(path);
        if (command) {
            const slot = delays[Number(command[2] || 0)];
            if (!slot?.pending || slot.released) return res.writeHead(409).end();
            if (command[1] === 'resume') {
                slot.released = true;
                slot.resolve();
            }
            return res.writeHead(204).end();
        }
        const slot = delays.find(item => item.path === path && !item.released);
        if (slot) {
            slot.pending = true;
            await slot.promise;
        }
    }
    if (!files.has(path)) return res.writeHead(404).end();
    res.writeHead(200, { 'content-type': types[extname(path)] }).end(files.get(path));
});

server.listen(0, '127.0.0.1');
await once(server, 'listening');
const port = server.address().port;
origin = 'http://127.0.0.1:' + port;
const url = origin + '/check';
if (engine === 'serve') {
    console.log(origin);
} else {
    let category = 'launch';
    try {
        if (engine === 'ios') {
            category = 'startup';
            const start = Date.now();
            await launchIOS(async attempt => {
                let outcome = 'accepted';
                try {
                    await exec('xcrun', ['simctl','openurl',process.env.SIMULATOR_ID,url], { timeout: 40000 });
                } catch (error) {
                    outcome = error.killed ? 'timeout' : 'rejected';
                    throw error;
                } finally {
                    // Never log simulator output, URLs, or device identifiers.
                    console.log('Open attempt', attempt, outcome, 'after', Math.round((Date.now() - start) / 1000), 's');
                }
            }, () => testing);
            console.log('Simulator browser reached the test page.');
        } else if (engine === 'android') {
            category = 'startup';
            await launchAndroid(exec, port, () => testing);
        } else {
            const playwright = await import('playwright');
            browser = engine === 'edge' ? await playwright.chromium.launch({ channel: 'msedge' })
                : await playwright[engine].launch();
            // Both writers run in dedicated workers on the loopback origin.
            const context = await browser.newContext({ serviceWorkers:'block' });
            await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
            await (await context.newPage()).goto(url, { waitUntil: 'domcontentloaded' });
        }
        category = 'timeout';
        const result = await Promise.race([report, new Promise(resolve => { timer = setTimeout(resolve, Math.min(600000, 180000 + cases.length * 2500)); })]);
        if (!result) throw Error();
        category = 'wrong-browser';
        if (!browserMatches(engine, result.agent)) throw Error();
        try { console.log(evidence(engine, cases, result.rows)); }
        catch (err) { category = err.message; throw err; }
    } catch {
        console.error('verification failed ' + engine + ' ' + category);
        process.exitCode = 1;
    } finally {
        clearTimeout(timer);
        server.close();
        server.closeAllConnections();
        await browser?.close();
    }
}
