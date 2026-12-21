export const pages = [
    { path: '/tools/diagnostics.html', workers: ['/assets/calc.js'], delays: [{ missing: '/assets/calc.js' }] },
    { path: '/tools/default.html' }
];
export const cases = ['unavailable', 'retry', 'unlisted', 'default'].map(id => ({ id }));
