import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 95 || hash.digest('hex') !== '62262d9c2bfadd8847aec42952d3eac85d5bfe17376e291a49de33c672b328d9') {
        throw Error('Unexpected site snapshot');
    }
}
