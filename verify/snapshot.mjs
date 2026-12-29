import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 90 || hash.digest('hex') !== '1196092aebfe4c4b2942b7f5053c6855b36e796e608630346f6a362aa73dc63a') {
        throw Error('Unexpected site snapshot');
    }
}
