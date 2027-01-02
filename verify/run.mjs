import { encoderProbe, workerAsset, startupPaths, holdResponse, startupCommand, routePath, checkPage } from './preflight.mjs';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { contentType } from './content-type.mjs';
import { fileURLToPath } from 'node:url';
import { browserMatches, evidence, navigationSummary, evaluate } from './results.mjs';
import { launchIOS, openFailure, safariDeadline } from './ios.mjs';
import { launchAndroid } from './android.mjs';
import { checkSnapshot } from './snapshot.mjs';
import { sampleWord } from './sample.mjs';
import { cases, pages } from './plan.js';

const exec = promisify(execFile);
const engine = process.argv[2];
const root = fileURLToPath(new URL('../site/', import.meta.url));
const files = new Map();
for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (entry.isDirectory()) continue;
    const file = resolve(entry.parentPath, entry.name);
    const key = '/' + file.slice(root.length).replaceAll('\\', '/');
    if (!entry.isFile() || (key !== '/.nojekyll' && !contentType(key))) throw Error('unexpected-site-file');
    files.set(key, readFileSync(file));
}
if (files.get('/.nojekyll')?.length !== 0) throw Error('missing-or-invalid-publishing-marker');
checkSnapshot(files);
files.delete('/.nojekyll'); // Include the marker in the digest and keep it off the HTTP server.
if (!pages.length || pages.some(page => !files.has(page.path))) throw Error('missing-page');
const runtimePaths = new Set(files.keys());
for (const name of ['entry.js', 'browser.js', 'plan.js', 'controls.js', 'journeys.js', 'locales.js', 'navigation.js']) files.set('/' + name, readFileSync(new URL(name, import.meta.url)));
const driver = '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<style>body{margin:0}iframe{border:0;display:block}</style><iframe height="960"></iframe><script type="module" src="/browser.js"></script>';
let origin, timer, browser;
let complete;
let testing = false;
let checkVisits = 0;
let reported = 0;
let lastProgress = 0;
let report = new Promise(resolve => { complete = resolve; });
// Worker permissions belong to the page that needs them. Accept only complete
// script names from the already pinned site, never origins, blobs or patterns.
const workers = new Map();
for (const page of pages) {
    const paths = page.workers || [];
    if (!Array.isArray(paths) || paths.some(path => !workerAsset(path, files))) {
        throw Error('invalid-worker-list');
    }
    if (paths.length) workers.set(page.path, paths);
    // WebKit also checks the module worker response when it imports a script.
    // Permit exact imports for that worker within this page's pinned paths.
    for (const [owner, imports] of Object.entries(page.workerImports ?? {})) {
        if (!paths.includes(owner) || workers.has(owner) ||
            !Array.isArray(imports) || !imports.length ||
            imports.some(path => path === owner || !paths.includes(path))) {
            throw Error('invalid-worker-imports');
        }
        workers.set(owner, imports);
    }
}
const trial = encoderProbe(pages[0], runtimePaths);
if (trial) {
    files.set('/encoder-check.js', Buffer.from(trial));
    // Chromium applies the driver's worker policy to every static module import.
    workers.set('/check', ['/encoder-check.js', '/locales.js', ...pages[0].workers]);
    workers.set('/encoder-check.js', ['/locales.js', ...pages[0].workers]);
}
// Hold one response per planned interruption. Tests can resume it, but only
// the checked-in plan can make a pinned asset unavailable for that request.
const [delays] = pages.map(page => startupPaths(runtimePaths, page));
if (engine === '--check') {
    // Exercise the same result validation as the hosted Linux job before
    // spending browser time on a new snapshot.
    try {
        await exec(process.execPath, ['--test', fileURLToPath(new URL('./results.test.mjs', import.meta.url))]);
    } catch {
        throw Error('Result validation failed. Run node --test verify/results.test.mjs for details.');
    }
    console.log('Verified pinned site, page paths, workers, startup dependencies and result validation.');
    process.exit(0);
}
// Only synthetic responses can be used as linked pictures. Count visits to
// these known paths without recording arbitrary URLs, headers or content.
const blue = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAMAAAACCAIAAAASFvFNAAAAEElEQVR4nGNQrjgMQQxwFgBOXAg1Lpb1IQAAAABJRU5ErkJggg==', 'base64');
const visits = [0, 0, 0, 0];
const requests = ['/media-blue.png', '/media-note.png', '/media-path.png', '/media-link'];
const examples = pages.some(page => page.documentSamples === true);
if (examples && ['/counts', '/sample.docx', ...requests].some(path => files.has(path))) {
    throw Error('sample-conflict');
}
if (examples) files.set('/sample.docx', sampleWord());
const pictures = pages.some(p => p.imageSamples === true);
const waitingPictures = new Map();
const samples = new Set(['/media/remote.png','/media/receipt.png','/media/later.png','/media/another.png']);
const localAddress = () => 'http://localhost:' + new URL(origin).port;
const isPicture = url => pictures && url.origin === localAddress() && samples.has(url.pathname) && !url.search;
let changeSwatch = false;
const swatch = shade => '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="72"><rect width="120" height="72" fill="'+shade+'"/></svg>';
function fixture(req,res) {
    if (!pictures || !testing || engine === 'serve' || req.method !== 'GET') return false;
    if (req.headers.host === new URL(localAddress()).host) {
        // A second origin on the same loopback listener can serve only these
        // synthetic PNGs. There is no access to the site or command endpoints.
        if (!samples.has(req.url)) return false;
        const finish=()=>res.writeHead(200, {'Content-Type':'image/png','Cache-Control':'no-store'}).end(blue);
        if(req.url==='/media/later.png'||req.url==='/media/another.png'){
            const pending=waitingPictures.get(req.url)||[];
            pending.push(finish);
            waitingPictures.set(req.url,pending);
        }else finish();
        return true;
    }
    if(req.headers.host!==new URL(origin).host) return false;
    if(req.url==='/media/current.svg'){
        res.writeHead(200,{'Content-Type':'image/svg+xml','Cache-Control':'no-store'}).end(swatch(changeSwatch?'blue':'red'));
        return true;
    }
    if(req.url==='/media/replace') {
        changeSwatch=true;
        res.writeHead(204).end();
        return true;
    }
    const query=/^\/media\/(ready|serve)\/(later|another)$/.exec(req.url);
    if(!query)return false;
    const key='/media/'+query[2]+'.png';
    const items=waitingPictures.get(key);
    if(query[1]==='serve'&&items) {
        waitingPictures.delete(key);
        for (const finish of items)finish();
    }
    res.writeHead(items?204:409,{'Cache-Control':'no-store'}).end();
    return true;
}
const server = createServer(async (req, res) => {
    if(fixture(req,res))return;
    if (req.headers.host !== new URL(origin).host) return res.writeHead(403).end();
    const route = routePath(new URL(req.url, origin).pathname, runtimePaths);
    if (!route) return res.writeHead(404).end();
    const { path, prefix } = route;
    res.setHeader('Cache-Control', 'no-store');
    const permitted = workers.get(path)?.map(file => origin + prefix + file).join(' ') || "'none'";
    // A sandboxed page preview inherits its document's script policy.
    // Only opted-in, pinned documents can load their embedded scripts.
    const embedded = pages.some(p => p.embeddedScripts === true && p.path === path) ? ' data:' : '';
    // Only the driver reads in-memory downloads to compare the locally generated bytes.
    const downloads = path === '/check' ? ' blob:' : '';
    res.setHeader('Content-Security-Policy', "default-src 'self' data: blob:; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'" + embedded + "; style-src 'self' 'unsafe-inline'; connect-src 'self'" + downloads + "; frame-src 'self'; form-action 'none'; worker-src " + permitted + (pictures ? "; img-src 'self' data: blob: " + localAddress() + "/media/" : ''));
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
    const launch = path === '/startup' && engine === 'android';
    if (launch && !checkVisits) {
        return res.writeHead(200, { 'content-type': 'text/html' })
            .end('<meta charset="utf-8"><script>location.replace("/check")</script>');
    }
    // A late Android launch must not replace the active document with
    // the redirect page before the duplicate visit is recognized.
    if (path === '/check' || launch) {
        const document = parts.length>1 ? driver.replace('<meta name="viewport"', '<meta name="range" content="'+part.begin+','+part.end+'"><meta name="viewport"') : driver;
        const page = checkPage(engine, ++checkVisits, document);
        if (page.status === 409) complete({ repeatedNavigation: true });
        if (page.status === 204) console.log('Ignored a late device visit.');
        testing = true;
        return res.writeHead(page.status, page.headers).end(page.body);
    }
    if (testing && engine !== 'serve') {
        // Accept bounded case counts, never log browser text or payloads.
        const count = Number(/^\/progress\/(\d{1,6})$/.exec(path)?.[1]);
        if (Number.isInteger(count) && count > 0 && count <= cases.length) {
            if (count > reported && (engine === 'android' || engine === 'ios')) {
                reported = count;
                lastProgress = performance.now();
                console.log('Completed checks ' + count + '/' + cases.length);
            }
            return res.writeHead(204).end();
        }
        if (examples && req.method === 'GET') {
            const image = requests.indexOf(path);
            if (image >= 0) {
                visits[image]++;
                const type = image === 0 ? 'application/octet-stream' : 'image/png';
                return res.writeHead(200, { 'content-type':type }).end(image === 0 ? blue : '<title>Note</title>');
            }
            if (path === '/counts') return res.writeHead(200, { 'content-type':'application/json' }).end(JSON.stringify(visits));
        }
        const command = /^\/(waiting|resume)(?:\/(\d+))?$/.exec(path);
        if (command) {
            const slot = delays[Number(command[2] || 0)];
            return startupCommand(slot, command[1], res);
        }
        const slot = delays.find(item => item.path === path && !item.released);
        if (slot) {
            await holdResponse(slot, res);
            if (res.destroyed) return;
            if (slot.unavailable) return res.writeHead(404).end();
        }
    }
    if (!files.has(path)) return res.writeHead(404).end();
    res.writeHead(200, { 'content-type': contentType(path) }).end(files.get(path));
});

// Split only at a declared boundary before an independent visit. A failed,
// incomplete or repeated navigation stops the whole run. No case is replayed.
export function sessions(engine, cases) {
    const fresh = [0];
    for (let i=1;i<cases.length;i++) {
        if (engine==='ios' && cases[i].freshSafari===true) fresh.push(i);
    }
    return fresh.map((begin,i)=>({begin, end:fresh[i+1]??cases.length}));
}

export function acceptSegment(cases, rows, part, incoming) {
    if(rows.length!==part.begin || !(part.end>part.begin) || part.end>cases.length) throw Error('segment-order');
    const segment=cases.slice(part.begin,part.end);
    evaluate(segment,incoming);
    if(incoming.some((row,i)=>row.id!==segment[i].id)) throw Error('segment-order');
    rows.push(...incoming);
}
const parts = sessions(engine,cases);
const rows=[];
let part=parts[0];
const origins=new Set();
async function nextOrigin(){
    server.listen(0,'127.0.0.1');
    await once(server,'listening');
    const port=server.address().port;
    origin='http://127.0.0.1:'+port;
    if(origins.has(origin)) throw Error('origin-reuse');
    origins.add(origin);
    return port;
}
async function quarantine(){
    const closing=once(server,'close');
    server.close();
    server.closeAllConnections();
    await closing;
}
let port=await nextOrigin();
let url=origin+'/check';
if (engine === 'serve') {
    console.log(origin);
} else {
    let category = 'launch';
    try {
      let started;
      const normal = Math.min(600000, 180000 + cases.length * 2500);
      for (part of parts) {
        if (part.begin) {
            category = 'close-listener';
            const boundary = performance.now();
            await quarantine();
            const stopped = performance.now();
            console.log('Closed previous listener in', Math.ceil(stopped - boundary), 'ms');
            category = 'stop-safari';
            // A busy simulator can take longer to answer than a browser action.
            // Charge the stop to the existing visit budget. Never retry a case.
            const remaining = started + safariDeadline(normal, lastProgress - started) - stopped;
            if (remaining <= 0) {
                category = 'timeout';
                throw Error();
            }
            const timeoutMs = Math.min(90000, Math.ceil(remaining));
            let outcome = 'accepted';
            try {
                await exec('xcrun', ['simctl', 'terminate', process.env.SIMULATOR_ID, 'com.apple.mobilesafari'], { timeout: timeoutMs });
            } catch (error) {
                outcome = openFailure(error);
                throw error;
            } finally {
                console.log('Safari stop', outcome, 'after', Math.ceil(performance.now() - stopped), 'ms');
            }
            category = 'new-listener';
            checkVisits=0;
            testing=false;
            report=new Promise(resolve=>{complete=resolve});
            port=await nextOrigin();
            url=origin+'/check';
        }
        if (engine === 'ios') {
            category = 'startup';
            const start = Date.now();
            await launchIOS(async (attempt, timeout) => {
                let outcome = 'accepted';
                try {
                    await exec('xcrun', ['simctl','openurl',process.env.SIMULATOR_ID,url], { timeout });
                } catch (error) {
                    outcome = openFailure(error);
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
            // Leave the sandboxed document untouched. Only explicitly listed
            // same-origin worker assets can load on the selected page.
            const context = await browser.newContext();
            await context.route('**/*', route => (new URL(route.request().url()).origin === origin || (route.request().resourceType()==='image' && isPicture(new URL(route.request().url())))) ? route.continue() : route.abort());
            await (await context.newPage()).goto(url, { waitUntil: 'domcontentloaded' });
        }
        category = 'timeout';
        const start = started ??= performance.now();
        const timeout = new Promise(resolve => {
            function checkTime() {
                const limit = engine === 'ios' ? safariDeadline(normal, lastProgress - start) : normal;
                const remaining = start + limit - performance.now();
                if (remaining <= 0) resolve();
                else timer = setTimeout(checkTime, Math.ceil(remaining));
            }
            checkTime();
        });
        const result = await Promise.race([report, timeout]);
        if (!result) throw Error();
        if (result.repeatedNavigation) {
            category = 'repeated-navigation';
            throw Error();
        }
        category = 'wrong-browser';
        if (!browserMatches(engine, result.agent)) throw Error();
        clearTimeout(timer);
        try { acceptSegment(cases,rows,part,result.rows); }
        catch (error) {category=error.message;throw error;}
      }
      const summary=navigationSummary(rows);
      if(summary)console.log(summary);
      try { console.log(evidence(engine,cases,rows)); }
      catch(error) {category=error.message;throw error;}
    } catch {
        console.error('verification failed ' + engine + ' ' + category);
        process.exitCode = 1;
    } finally {
        clearTimeout(timer);
        if(server.listening)await quarantine();
        await browser?.close();
    }
}
