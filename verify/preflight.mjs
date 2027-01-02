import { maxSimulatorOpens } from './ios.mjs';
import { moduleAsset } from './content-type.mjs';

// Some bundlers retain periods inside a script name. Require a single
// filename in the pinned inventory and reject subdirectories and URL patterns.
export function workerAsset(path, files) {
    return typeof path === 'string' && (moduleAsset(path) || /^\/assets\/[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*\.js$/.test(path)) && files.has(path);
}

// Only the pinned site can provide resources for the startup tests.
export function startupPaths(runtimePaths, page) {
    const holds = page.delays ?? (page.module === undefined ? [] : [page.module]);
    if (!Array.isArray(holds)) throw Error('invalid-startup-plan');
    return holds.map(item => {
        const path = typeof item === 'string' ? item : item?.missing;
        if (!runtimePaths.has(path)) throw Error('missing-startup-file');
        const unavailable = typeof item !== 'string';
        if (unavailable && !/^\/assets\/[A-Za-z0-9_-]+\.js$/.test(path)) throw Error('invalid-missing-asset');
        return { path, unavailable, ...Promise.withResolvers(), pending: 0, released: false };
    });
}

// A request counts only while its connection is still open. A deferred
// script and its preload can both be waiting for the same interruption.
export function holdResponse(slot, res) {
    slot.pending++;
    res.once('close', () => { slot.pending--; });
    if (slot.waiter) {
        const waiter = slot.waiter;
        delete slot.waiter;
        if (!waiter.destroyed) waiter.writeHead(204).end();
    }
    return slot.promise;
}

// Answer once the actual request is held. Polling a busy device can deliver
// a stale 409 and consume a second round trip. The client owns the deadline.
export function startupCommand(slot, command, res) {
    if (!slot || slot.released) return res.writeHead(409).end();
    if (command === 'waiting' && !slot.pending && !slot.waiter) {
        slot.waiter = res;
        res.once('close', () => {
            if (slot.waiter === res) delete slot.waiter;
        });
        return;
    }
    if (!slot.pending) return res.writeHead(409).end();
    if (command === 'resume') {
        slot.released = true;
        slot.resolve();
    }
    return res.writeHead(204).end();
}

// A deliberately failed module can stay failed in a later frame in WebKit.
// Separate its URL without changing site bytes or exposing any runner paths.
export function routePath(request, runtimePaths) {
    const prefix = '/outage';
    if (!request.startsWith(prefix + '/')) return { path: request, prefix: '' };
    const path = request.slice(prefix.length);
    return runtimePaths.has(path) ? { path, prefix } : null;
}

// A queued openurl can reach the same Safari tab after the first visit.
// A 409 replaces that document. A 204 keeps its running checks alive.
export function checkPage(engine, visit, driver) {
    // A single Android launch can request the page twice. Keep one live
    // driver per device. Excess visits fail, even if a prior case passed.
    const limit = engine === 'ios' ? maxSimulatorOpens : engine === 'android' ? 2 : 0;
    if (limit && visit > limit) {
        return { status: 409, headers: { 'content-type': 'text/plain' }, body: 'Repeated test page navigation.' };
    }
    if (limit && visit > 1) return { status: 204 };
    return { status: 200, headers: { 'content-type': 'text/html' }, body: driver };
}

// Only the driver can launch this fixed, same-origin test worker. Its first import
// supplies the browser boundary, then the second loads the unchanged site worker.
export function encoderProbe(page, files) {
    if (page.encoderTrial === undefined) return null;
    const path = page.encoderTrial;
    if (!workerAsset(path, files) || !Array.isArray(page.workers) || !page.workers.includes(path)) {
        throw Error('invalid-encoder-trial');
    }
    return 'import "/locales.js";\nimport ' + JSON.stringify(path) + ';\n';
}
