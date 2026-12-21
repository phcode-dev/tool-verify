import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 7 || hash.digest('hex') !== '3f8fb9d949ca0da41df4366279f751642d4998811e071b9708283d5dc1b12216') {
        throw Error('Unexpected site snapshot');
    }
}
