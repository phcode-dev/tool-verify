// Navigation readiness belongs to the runner. Each suite supplies its own
// control selector so switching pages never replaces this contract.
export function loadState(doc, previous, path, selector) {
    if (!doc || doc === previous) return 'previous';
    if (doc.location.pathname !== path) return 'destination';
    if (doc.readyState !== 'complete') return 'loading';
    return doc.querySelector(selector) ? 'ready' : 'control';
}

// A document may become interactive before our server has received its
// deferred script request. Only 204 confirms that the requested slot is held.
export async function waitForHold(slot, timeoutMs, request = fetch) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        while (!controller.signal.aborted) {
            const { status } = await request('/waiting/' + slot, { signal: controller.signal });
            if (controller.signal.aborted) break;
            if (status === 204) return;
            if (status !== 409) throw Error('navigation');
            await new Promise(resolve => setTimeout(resolve, 25));
        }
    } catch (error) {
        if (!controller.signal.aborted) throw error;
    } finally {
        clearTimeout(timer);
    }
    throw Error('startup-timeout');
}

// Submit the last result directly. An extra progress request can fail
// after every case has run and prevent the result from reaching the server.
export function progressDue(count, size) {
    return count < size && (count === 1 || count % 8 === 0);
}
