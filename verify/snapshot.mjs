import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 119 || hash.digest('hex') !== '94e8650a7891081158677be3986ab6fdddcc2045c840977c39473eaf6e9d7958') {
        throw Error('Unexpected site snapshot');
    }
}
