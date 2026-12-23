import { createHash } from 'node:crypto';

// Never print a browser-supplied label, path, error or payload.
export function navigationSummary(rows) {
    if (!Array.isArray(rows)) return;
    const valid=n=>Number.isSafeInteger(n) && n>=0 && n<=600000;
    let slowest=0, gap=0, count=0;
    for (const row of rows) {
        const t=row?.timing;
        if (!t || !valid(t.ms) || !valid(t.gap) ||
            !['previous','destination','loading','control','ready'].includes(t.state)) continue;
        if (row.status!=='pass') return 'Last navigation state '+t.state+' at '+t.ms+' ms, largest gap '+t.gap+' ms';
        slowest=Math.max(slowest,t.ms);
        gap=Math.max(gap,t.gap);
        count++;
    }
    if (count) return 'Navigations '+count+', slowest '+slowest+' ms, largest gap '+gap+' ms';
}

export function fingerprint(records) {
    const ids = records.map(record => record.id).sort();
    return createHash('sha256').update(JSON.stringify(ids)).digest('hex');
}

export function evidence(engine, cases, rows) {
    const count = evaluate(cases, rows);
    return 'verified ' + engine + ' passed=' + count + ' failed=0 skipped=0 cases=' + fingerprint(rows);
}

export function evaluate(cases, rows) {
    const ids = new Set(cases.map(c => c.id));
    if (cases.some(c => typeof c.id !== 'string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(c.id)) ||
        !ids.size || ids.size !== cases.length || !Array.isArray(rows) || rows.length > ids.size) {
        throw Error('incomplete');
    }
    for (const row of rows) {
        if (!ids.delete(row?.id)) throw Error('unexpected-or-duplicate');
        if (row.status !== 'pass') {
            const allowed = ['page-language','switch-language','active-language','language-menu','language','controls','initial','overflow','sync','css','preview','reset','timeout','startup-timeout','load-timeout','action-timeout','switch-timeout','browser','selection','copy','labels','layout','layer','theme','events','navigation','bounds','recovery','translation','alignment','wrapping'];
            throw Error(row.id + ' ' + (allowed.includes(row.status) ? row.status : 'invalid-result'));
        }
    }
    // The driver stops after a timed-out case. Report the known failing ID
    // before rejecting an otherwise successful but incomplete prefix.
    if (ids.size) throw Error('incomplete');
    return rows.length;
}

export function browserMatches(engine, agent) {
    if (engine === 'ios') return /iPhone.*Mobile\/.*Safari\//.test(agent) && !/CriOS|FxiOS/.test(agent);
    if (engine === 'android') return /Android.*Chrome\/.*Mobile/.test(agent) && !/; wv\)/.test(agent);
    if (engine === 'edge') return /Windows.*Edg\//.test(agent);
    if (engine === 'firefox') return /Firefox\//.test(agent);
    if (engine === 'webkit') return /AppleWebKit.*Safari\//.test(agent) && !/Chrome\//.test(agent);
    return engine === 'chromium' && /Chrome\//.test(agent) && !/Edg\//.test(agent);
}
