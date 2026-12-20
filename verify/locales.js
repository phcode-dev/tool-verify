import { bundle } from './plan.js';
import { frame, check, press, until, ready } from './entry.js';

export async function labels(locale) {
    const response = await fetch(bundle(locale));
    check(response.ok, 'translation');
    return (await response.json()).strings;
}

export async function change(doc, locale) {
    const toggle = Array.from(doc.querySelectorAll('.language-selector-btn')).find(node => node.offsetWidth);
    check(toggle, 'language');
    toggle.click();
    press(doc, '.language-selector.open button[data-lang="' + locale + '"]');
    await until(() => frame.contentDocument === doc && doc.documentElement.lang === locale &&
        ready(doc)?.dataset.lang === locale, 'language');
    return labels(locale);
}

export function pageBundlesOnly(doc, locale) {
    const paths = doc.defaultView.performance.getEntriesByType('resource').map(row => new URL(row.name).pathname);
    check(paths.includes(bundle(locale)) &&
        !paths.some(path => /^\/strings\/translated\/(?!languages\.)[^/]+\.json$/.test(path)), 'translation');
}
