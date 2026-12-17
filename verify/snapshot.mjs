import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 89 || hash.digest('hex') !== '887dd058efb3e99eafb1296c222cb6562352326f4c7377b87cbcd87b66fe8ce7') {
        throw Error('Unexpected site snapshot');
    }
}
