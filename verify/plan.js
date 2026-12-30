// Driver check only. The already-published snapshot stays unchanged.
export const pages = [{ path: '/tools/html-decoder.html' }];
export const cases = [
    { id: 'open-one', lang: 'en', symbol: '&amp;', text: '&' },
    { id: 'same-one', lang: 'en', symbol: '&#62;', text: '>' },
    { id: 'open-two', lang: 'en', symbol: '&lt;', text: '<', freshSafari: true },
    { id: 'same-two', lang: 'en', symbol: '&#x2605;', text: '★' },
    { id: 'open-three', lang: 'en', symbol: '&quot;', text: '"', freshSafari: true }
];
