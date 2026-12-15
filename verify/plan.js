// An explicit plan prevents empty directories from becoming passing runs.
export const pages = [{ path: '/index.html', lang: 'en' }];
export const fields = { input: 'offset', range: 'slider', output: 'result', sample: 'sample', reset: 'reset' };
export const widths = [390, 1280];
export const cases = pages.flatMap(page => widths.map(width => ({ ...page, width, id: page.lang + '-' + width })));
