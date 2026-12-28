import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 117 || hash.digest('hex') !== '08b9cc96463c0baba5971345dadec7ca25ae3e7c8ef1bb9c8ced293c1cc0dc08') {
        throw Error('Unexpected site snapshot');
    }
}
