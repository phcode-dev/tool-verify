// Navigation readiness belongs to the runner. Each suite supplies its own
// control selector so switching pages never replaces this contract.
export function loadState(doc, previous, path, selector) {
    if (!doc || doc === previous) return 'previous';
    if (doc.location.pathname !== path) return 'destination';
    if (doc.readyState !== 'complete') return 'loading';
    return doc.querySelector(selector) ? 'ready' : 'control';
}
