// A changed query creates a second module identity when an encoder imports
// the original worker. Keep its URL intact. Consume the fault once.
export function rasterProbe(workers, target) {
    const supported = workers.has(target) &&
        /^\/assets\/image-converter-worker-[A-Za-z0-9_-]{8}\.js$/.test(target);
    let armed = false;
    return {
        arm() {
            if (!supported || armed) return false;
            return armed = true;
        },
        take(url) {
            if (!armed || url !== target) return false;
            armed = false;
            return true;
        }
    };
}
