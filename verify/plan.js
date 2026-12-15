export const pages = ['en', 'es', 'fr', 'de', 'pt-br'].map(lang => ({
    lang,
    path: '/tools/' + (lang === 'en' ? '' : lang + '/') + 'box-shadow-generator.html'
}));
export const fields = {
    input: 'shadowX', range: 'shadowXSlider', output: 'shadowCss',
    sample: 'shadowPreview', reset: 'shadowReset', inset: 'shadowInset'
};
export const widths = [390, 1280];
export const cases = pages.flatMap(page => widths.map(width => ({ ...page, width, id: page.lang + '-' + width })));
