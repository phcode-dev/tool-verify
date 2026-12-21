import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 143 || hash.digest('hex') !== 'b5148794a9a7179938f206fdacf01e78d4a930ec1febeb2374d7c1d06bf8b257') {
        throw Error('Unexpected site snapshot');
    }
}
