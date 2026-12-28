import { routePath } from './preflight.mjs';

// A query on just the worker would identify it differently when a codec
// imports it by relative path. Keep one module identity per test.
export function rasterProbe(workers, target, cases) {
    const prefixes = cases.filter(item => item.probe !== undefined).map(item => item.probe);
    if (prefixes.some(prefix => typeof prefix !== 'string' || !/^\/probe-[a-z0-9-]+$/.test(prefix)) ||
        new Set(prefixes).size !== prefixes.length) throw Error('invalid-raster-plan');
    const supported = workers.has(target) &&
        /^\/assets\/image-converter-worker-[A-Za-z0-9_-]{8}\.js$/.test(target);
    const pending = new Set(supported ? prefixes.map(prefix => prefix + target) : []);
    let armed = false;
    return {
        route(request, files) {
            const prefix = prefixes.find(base => request.startsWith(base + '/'));
            if (!prefix) return routePath(request, files);
            const path = request.slice(prefix.length);
            return files.has(path) ? { path, prefix } : null;
        },
        arm() {
            if (!pending.size || armed) return false;
            return armed = true;
        },
        take(url) {
            if (!armed || !pending.delete(url)) return false;
            armed = false;
            return true;
        }
    };
}
