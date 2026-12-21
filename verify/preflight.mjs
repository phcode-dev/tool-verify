// Only the pinned site can provide resources for the startup tests.
export function startupPaths(runtimePaths, page) {
    const holds = page.delays ?? (page.module === undefined ? [] : [page.module]);
    if (!Array.isArray(holds)) throw Error('invalid-startup-plan');
    return holds.map(item => {
        const path = typeof item === 'string' ? item : item?.missing;
        if (!runtimePaths.has(path)) throw Error('missing-startup-file');
        const unavailable = typeof item !== 'string';
        if (unavailable && !/^\/assets\/[A-Za-z0-9_-]+\.js$/.test(path)) throw Error('invalid-missing-asset');
        return { path, unavailable, ...Promise.withResolvers(), pending: false, released: false };
    });
}
