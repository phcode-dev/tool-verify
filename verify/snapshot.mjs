import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 145 || hash.digest('hex') !== '4ecf641c08eecf096dc4a9c957545acaf2fd00fa56ce913132b0d52c964e19f5') {
        throw Error('Unexpected site snapshot');
    }
}
