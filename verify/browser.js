import { cases } from './plan.js';
import { welcome, basic, order, boot } from './entry.js';
import { convert } from './controls.js';
import { journeys } from './journeys.js';
import { openPage, locale, help } from './locales.js';

const frame = document.querySelector('iframe');
const start = { 'welcome-file':welcome, 'plain-input':basic, 'edit-order':order, 'early-actions':boot, 'help-and-files':help };
let sample, session;
async function check(item) {
    if (start[item.id]) {
        session = undefined;
        return start[item.id](frame);
    }
    if (item.entry) {
        sample ??= await openPage(frame);
        return convert(sample, item);
    }
    sample = undefined;
    // Keep cases that instrument browser APIs, count events or navigate
    // isolated. Use Clear between ordinary edits and language changes.
    if (['save-exact','worker-unavailable','load-denied','copy-declined',
        'data-boundary','clean-navigation'].includes(item.id)) {
        session = undefined;
        return journeys[item.id](await openPage(frame));
    }
    if (!session) session = await openPage(frame);
    else {
        if (session.d.documentElement.lang !== 'en') await session.language('en');
        session.hit('clearBtn');
        session.hit('jsonCodeTab');
        session.set('jsonIndent', '2');
        frame.width = 390;
        frame.height = 850;
        if (['jsonInput','jsonOutput','jsonSearch','jsonPointer'].some(id => session.value(id)) ||
            !session.get('jsonDownloadBtn').disabled || !session.get('jsonTreePanel').hidden) throw Error('reset');
    }
    if (item.code) return locale(session, item.code);
    return journeys[item.id](session);
}

const results = [];
for (const item of cases) {
    let timer, status = 'pass';
    try {
        await Promise.race([check(item), new Promise((_, reject) => {
            timer = setTimeout(() => reject(Error('timeout')), 30000);
        })]);
    } catch (error) {
        status = error?.message && error.message !== 'pass' ? error.message : 'browser';
    } finally {
        clearTimeout(timer);
    }
    results.push({ id: item.id, status });
    if (status === 'timeout') break;
    if (results.length % 12 === 0) await fetch('/progress/' + results.length);
}
await fetch('/done', { method: 'POST', body: JSON.stringify(results) });
