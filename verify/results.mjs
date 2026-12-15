export function evaluate(cases, rows) {
    const ids = new Set(cases.map(c => c.id));
    if (!ids.size || ids.size !== cases.length || !Array.isArray(rows) || rows.length !== ids.size) {
        throw Error('incomplete');
    }
    for (const row of rows) {
        if (!ids.delete(row?.id)) throw Error('unexpected-or-duplicate');
        if (row.status !== 'pass') {
            const allowed = ['language','controls','initial','overflow','sync','css','preview','reset','timeout','browser'];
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
