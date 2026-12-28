import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 98 || hash.digest('hex') !== 'f5f0a4782b12f959e39cf1d204e9b8bd7e4ce1ee8face7949550ab1fd2816f53') {
        throw Error('Unexpected site snapshot');
    }
}
