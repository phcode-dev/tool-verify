import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 97 || hash.digest('hex') !== '37ddf4a7a714b0fa1d9afea3dc390ef6afdc8e75886fd0a8dc43534d391f3b38') {
        throw Error('Unexpected site snapshot');
    }
}
