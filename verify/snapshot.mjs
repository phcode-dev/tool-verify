import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 137 || hash.digest('hex') !== '4358671919a5c60c49acaff743c65aadf3eab0cfe31efe34085adfe2ff9f839e') {
        throw Error('Unexpected site snapshot');
    }
}
