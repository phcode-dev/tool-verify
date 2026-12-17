import { createHash } from 'node:crypto';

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
        !ids.size || ids.size !== cases.length || !Array.isArray(rows) || rows.length !== ids.size) {
        throw Error('incomplete');
    }
    for (const row of rows) {
        if (!ids.delete(row?.id)) throw Error('unexpected-or-duplicate');
        if (row.status !== 'pass') {
            const allowed = ['language','controls','initial','overflow','sync','css','preview','reset','timeout','browser','selection','copy','labels','layout','layer','theme','events','navigation','bounds','recovery','translation','alignment','wrapping',
                'import-error','input-text','conversion-timeout','conversion-error','result-text',
                'download-state','download-type','download-bytes','sample-source','sample-render','sample-syntax','sample-lines'];
            throw Error(row.id + ' ' + (allowed.includes(row.status) ? row.status : 'invalid-result'));
        }
    }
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
