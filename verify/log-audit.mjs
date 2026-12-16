import { setTimeout as delay } from 'node:timers/promises';
import { fingerprint } from './results.mjs';
import { cases } from './plan.js';

// The job token has read access only to this public project.
const base = process.env.GITHUB_API_URL + '/repos/' + process.env.GITHUB_REPOSITORY + '/actions/';
const run = base + 'runs/' + process.env.GITHUB_RUN_ID;
async function read(url, text = false) {
    for (let attempt = 0; attempt < 5; attempt++) {
        const response = await fetch(url, {
            headers: { Authorization: 'Bearer ' + process.env.GH_TOKEN, Accept:'application/vnd.github+json' },
            signal: AbortSignal.timeout(20000)
        });
        if (response.ok) return text ? response.text() : response.json();
        if (![404, 409, 502, 503].includes(response.status)) break;
        await delay(5000);
    }
    throw Error('Cannot read the public evidence');
}
const { jobs } = await read(run + '/attempts/' + process.env.GITHUB_RUN_ATTEMPT + '/jobs');
const required = { macOS:['webkit','ios'], Windows:['edge'], Linux:['chromium','firefox','android'] };
for (const [platform, engines] of Object.entries(required)) {
    const job = jobs.find(j => j.name === platform);
    if (job?.conclusion !== 'success') throw Error('Incomplete job: ' + platform);
    if (platform === 'Linux') {
        const markers = job.steps.filter(step => step.name === 'publishing-marker');
        if (markers.length !== 1 || markers[0].conclusion !== 'success') throw Error('Missing publishing marker check');
    }
    const log = await read(base + 'jobs/' + job.id + '/logs', true);
    if (/demo-log-sentinel-83071|<!doctype html|<script[ >]|sourceMappingURL|\/research\/|\/tools\/[^\s]+\.html|\/assets\/[^\s]+\.(js|css)/i.test(log)) {
        throw Error('Unexpected content in public logs');
    }
    const summaries = log.split(/\r?\n/).map(line => line.replace(/^\d{4}-\d\d-\d\dT\S+ /, ''))
        .filter(line => line.startsWith('verified '));
    if (summaries.length !== engines.length) throw Error('Unexpected result count');
    for (const engine of engines) {
        const expected = 'verified ' + engine + ' passed=' + cases.length + ' failed=0 skipped=0 cases=' + fingerprint(cases);
        if (!summaries.includes(expected)) throw Error('Incomplete browser evidence for ' + engine);
    }
}
if ((await read(run + '/artifacts')).total_count !== 0) throw Error('Unexpected artifacts');
console.log('Public logs checked. All six browser runs accounted for.');
