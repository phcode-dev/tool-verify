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
                'render-pending', 'pasted-content', 'output-controls',
                // Only these fixed pixel classifications can appear in the public report.
                'script-preview-blank', 'script-preview-alpha', 'script-preview-color',
                'script-export-blank', 'script-export-alpha', 'script-export-color',
                'link-preview-blank', 'link-preview-alpha', 'link-preview-color',
                'link-export-blank', 'link-export-alpha', 'link-export-color',
                'comment-preview-blank', 'comment-preview-alpha', 'comment-preview-color',
                'comment-export-blank', 'comment-export-alpha', 'comment-export-color',
                'foreign-preview-blank', 'foreign-preview-alpha', 'foreign-preview-color',
                'foreign-export-blank', 'foreign-export-alpha', 'foreign-export-color',
                'entity-preview-blank', 'entity-preview-alpha', 'entity-preview-color',
                'entity-export-blank', 'entity-export-alpha', 'entity-export-color',
                'unsized-preview-blank', 'unsized-preview-alpha', 'unsized-preview-color',
                'unsized-export-blank', 'unsized-export-alpha', 'unsized-export-color',
                'inline-png-preview-blank', 'inline-png-preview-alpha', 'inline-png-preview-color',
                'inline-png-export-blank', 'inline-png-export-alpha', 'inline-png-export-color'
            ];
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
