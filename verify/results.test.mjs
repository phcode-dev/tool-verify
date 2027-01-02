import { encoderProbe, workerAsset, startupPaths, holdResponse, startupCommand, routePath, checkPage } from './preflight.mjs';
import { EventEmitter } from 'node:events';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { evaluate, browserMatches, evidence, navigationSummary } from './results.mjs';
import { loadState, waitForHold } from './navigation.js';
import { cases } from './plan.js';
import { contentType } from './content-type.mjs';

test('a fresh navigation still needs the correct, complete page and enabled control', () => {
    const page={location:{pathname:'/check'},readyState:'complete',querySelector:selector=>selector==='#start:enabled'};
    const state=doc=>loadState(doc,page,'/check','#start:enabled');
    assert.equal(state(null),'previous');
    assert.equal(state(page),'previous');
    assert.equal(state({...page,location:{pathname:'/other'}}),'destination');
    assert.equal(state({...page,readyState:'interactive'}),'loading');
    assert.equal(state({...page,querySelector:()=>null}),'control');
    assert.equal(state({...page}),'ready');
});

test('diagnostics report bounded states and times without changing evidence', () => {
    const pass={id:'one',status:'pass',timing:{ms:201,gap:37,state:'ready'}};
    const fail={id:'two',status:'load-timeout',timing:{ms:14005,gap:301,state:'control'}};
    assert.equal(navigationSummary([pass]),'Navigations 1, slowest 201 ms, largest gap 37 ms');
    assert.equal(navigationSummary([pass,fail]),'Last navigation state control at 14005 ms, largest gap 301 ms');
    assert.throws(()=>evaluate([pass,fail],[pass,fail]),{message:'two load-timeout'});
    for (const unsafe of [{state:'unexpected text'},{ms:10000000},{gap:-1},{ms:'raw'}]) {
        assert.equal(navigationSummary([{...fail,timing:{...fail.timing,...unsafe}}]),undefined);
    }
});

test('only exact, pinned worker scripts can have periods in the filename', () => {
    const ok = ['/assets/task-Z.js', '/assets/task.part-U2.js', '/assets/a.b.c.js'];
    const bad = ['/assets/task..x.js', '/assets/.h.js', '/assets/task.js?x', '/assets/task.js#hash',
        '/assets/task/part.js', 'blob:worker', 'https://example.invalid/module.js', '/assets/*.js',
        '/assets/task.css', '/assets/../part.js', '//assets/task.js'];
    const files = new Set([...ok, ...bad]);
    for (const path of ok) assert.equal(workerAsset(path, files), true);
    for (const path of [...bad, '/assets/missing.js', ['/assets/task.part-U2.js']]) {
        assert.equal(workerAsset(path, files), false);
    }
});

test('serve fingerprinted JPEG examples only from the asset directory', () => {
    for (const ext of ['jpg', 'jpeg']) {
        assert.equal(contentType('/assets/still-AB_1-bc2.' + ext), 'image/jpeg');
    }
    for (const file of ['/example.jpg', '/assets/note.jpg', '/assets/photo-1234567.jpg',
        '/assets/x/still-abcd1234.jpg', '/assets/still-abc12345.jpg.map', '/data/still-abc12345.jpeg']) {
        assert.equal(contentType(file), undefined);
    }
});

test('serve PDF samples only at fixed example paths', () => {
    assert.equal(contentType('/assets/samples/lesson-2.pdf'), 'application/pdf');
    assert.equal(contentType('/assets/image.png'), 'image/png');
    for (const name of ['/notes.pdf', '/assets/unsupported.pdf', '/assets/samples/sub/file.pdf',
        '/assets/samples/../file.pdf', '/assets/samples/.pdf', '/assets/samples/file.pdf.map']) {
        assert.equal(contentType(name), undefined, name);
    }
});

test('require every case exactly once with a successful result', () => {
    const rows = cases.map(({ id }) => ({ id, status:'pass' }));
    assert.equal(evaluate(cases, rows), cases.length);
    assert.throws(() => evaluate([], []));
    assert.throws(() => evaluate(cases, []));
    assert.throws(() => evaluate(cases, rows.slice(1)));
    assert.throws(() => evaluate(cases, [...rows.slice(1), rows[1]]));
    for (const status of ['skipped', 'timeout', 'failed', undefined]) {
        assert.throws(() => evaluate(cases, [{ ...rows[0], status }, ...rows.slice(1)]));
    }
});

test('a partial run retains its first safe failure without accepting missing cases', () => {
    const plan = [{ id:'one' }, { id:'two' }, { id:'three' }];
    const first = { id:'one', status:'pass' };
    const failure = status => evaluate(plan, [first, { id:'two', status }]);
    for (const category of ['timeout', 'startup-timeout', 'load-timeout', 'action-timeout', 'switch-timeout']) {
        assert.throws(() => failure(category), { message: 'two ' + category });
    }
    assert.throws(() => failure('pass'), { message:'incomplete' });
    assert.throws(() => failure('unexpected text'), { message:'two invalid-result' });
    assert.throws(() => evaluate(plan, [first, { id:'unknown', status:'timeout' }]),
        { message:'unexpected-or-duplicate' });
});

test('a large synthetic run requires the exact set of successful IDs', () => {
    const ids = Array.from({ length: 150 }, (_, i) => 'check-' + i);
    const plan = ids.map(id => ({ id }));
    const rows = ids.map(id => ({ id, status: 'pass' })).reverse();
    const sha = createHash('sha256').update(JSON.stringify(ids.slice().sort())).digest('hex');
    assert.equal(evidence('demo', plan, rows), 'verified demo passed=150 failed=0 skipped=0 cases=' + sha);
    for (const row of [{ id:'extra', status:'pass' }, rows[1], { ...rows[0], status:'skipped' }]) {
        assert.throws(() => evidence('demo', plan, [row, ...rows.slice(1)]));
    }
    assert.throws(() => evidence('demo', plan, rows.slice(1)));
    assert.throws(() => evidence('demo', [{ id:'bad/id' }], [{ id:'bad/id', status:'pass' }]));
});

test('require the intended browser family', () => {
    assert.equal(browserMatches('android', 'Android Chrome/1 Mobile Safari/1'), true);
    assert.equal(browserMatches('ios', 'iPhone AppleWebKit/1 Mobile/1 Safari/1'), true);
    assert.equal(browserMatches('ios', 'Macintosh AppleWebKit/1 Safari/1'), false);
    assert.equal(browserMatches('android', 'Windows Chrome/1 Safari/1'), false);
    assert.equal(browserMatches('edge', 'Windows Chrome/1 Safari/1'), false);
});

import { startupButton, launchFailure, launchAndroid } from './android.mjs';

test('only select specific emulator startup controls', () => {
    const node = (id, text) => '<node resource-id="' + id + '" text="' + text + '" bounds="[10,20][30,40]" />';
    assert.equal(startupButton(node('com.android.chrome:id/signin', 'Sign in')), undefined);
    assert.equal(startupButton(node('other:id/skip', 'Skip')), undefined);
    assert.equal(startupButton(node('com.android.chrome:id/positive_button', 'Accept')), undefined);
    assert.deepEqual(startupButton(node('com.android.chrome:id/secondary', 'Use without an account')),
        { category: 'skip-sign-in', x: 20, y: 30 });
    assert.equal(startupButton(node('android:id/aerr_wait', 'Wait')).category, 'system-wait');
    assert.equal(startupButton(node('com.android.permissioncontroller:id/permission_deny_button', 'Deny')).category,
        'decline-permission');
});

import { launchIOS, openFailure, safariDeadline } from './ios.mjs';

test('Safari can finish while checks advance and still has a hard deadline', () => {
    const budget = 180000 + 98 * 2500;
    assert.equal(budget, 425000);
    // The last report of the slow visit arrived four seconds before expiry.
    assert.equal(safariDeadline(budget, 421000), 541000);
    assert.equal(safariDeadline(budget, 0), budget);
    assert.equal(safariDeadline(budget, 300000), budget);
    assert.equal(safariDeadline(budget, 595000), 600000);
    assert.equal(safariDeadline(600000, 600000), 600000);
});

test('simulator launch requires a visit and never retries a running test', async () => {
    for (const first of ['rejected', 'late acknowledgement', 'arrived']) {
        let launches = 0;
        let started = false;
        await launchIOS(async () => {
            assert.equal(started, false);
            launches++;
            if (launches === 2 || first === 'arrived' || first === 'late acknowledgement') started = true;
            if (first === 'rejected' || first === 'late acknowledgement') throw Error('open');
        }, () => started, async () => {});
        assert.equal(launches, ['arrived', 'late acknowledgement'].includes(first) ? 1 : 2);
        assert.ok(started);
    }
    let launches = 0;
    await assert.rejects(launchIOS(async () => launches++, () => false, async () => {}), /startup/);
    assert.equal(launches, 1);
});

test('a late first visit can finish startup without reopening a running test', async () => {
    let elapsed = 0, attempts = 0;
    const visited = () => elapsed >= 75000;
    await launchIOS(async () => {
        assert.equal(visited(), false);
        attempts++;
    }, visited, async ms => { elapsed += ms; });
    assert.equal(attempts, 1);
    assert.equal(elapsed, 75000);
});

test('a missing first visit stays a bounded startup failure', async () => {
    let elapsed = 0, attempts = 0;
    await assert.rejects(launchIOS(async () => { attempts++; }, () => false, async ms => {
        elapsed += ms;
        assert.ok(elapsed <= 200000);
    }), /startup/);
    assert.equal(attempts, 1);
    assert.equal(elapsed, 190000);
});

test('an accepted simulator open can arrive after the rejection window', async () => {
    for (const refused of [false, true]) {
        for (const lag of [20000, 20500, 23500, 75000, 169500, Infinity]) {
            let time = 0, accepted;
            const sent = [];
            const start = launchIOS(async () => {
                sent.push(time);
                if (refused && sent.length === 1) throw Error('refused');
                accepted ??= time;
            }, () => time >= accepted + lag, async ms => { time += ms; }, () => time);
            if (lag === Infinity) await assert.rejects(start, /startup/);
            else await start;
            assert.deepEqual(sent, refused ? [0, 20000] : [0]);
            assert.equal(time, Math.min(accepted + lag, 190000));
        }
    }
});

test('reserve a late launch for a simulator that rejects both early commands', async () => {
    for (const ready of [95000, 120000]) {
        let time = 0, arrived = false;
        const attempts = [];
        await launchIOS(async () => {
            assert.equal(arrived, false);
            attempts.push(time);
            if (time < ready) throw Error('refused');
            arrived = true;
        }, () => arrived, async ms => { time += ms; });
        assert.equal(arrived, true);
        assert.equal(attempts.length, 3);
        assert.ok(time <= 150000);
    }
});

test('refused commands do not increase the startup budget or repeat a late visit', async () => {
    let time = 0, attempts = 0;
    const reject = async () => { attempts++; throw Error('refused'); };
    const sleep = async ms => { time += ms; };
    await assert.rejects(launchIOS(reject, () => false, sleep), /startup/);
    assert.equal(attempts, 3);
    assert.equal(time, 190000);
    time = 0;
    attempts = 0;
    await launchIOS(reject, () => time >= 60000, sleep);
    assert.equal(attempts, 2);
    assert.equal(time, 60000);
});

test('only allowlisted simulator error categories can appear in logs', () => {
    const stderr = 'before (domain=NSPOSIXErrorDomain, code=60): synthetic identifier';
    assert.equal(openFailure({ stderr }), 'rejected NSPOSIXErrorDomain 60');
    assert.equal(openFailure({ stderr, killed: true }), 'timeout');
    assert.equal(openFailure({ stderr: '(domain=untrusted, code=90)' }), 'rejected');
    assert.equal(openFailure({ stderr: '(domain=NSPOSIXErrorDomain, code=10000000)' }), 'rejected');
    assert.equal(openFailure({ stderr: 'arbitrary content' }), 'rejected');
});

test('startup plan pins delayed resources and deliberately interrupted scripts', () => {
    const files = new Set(['/assets/main.js', '/assets/helper.js', '/lang/es.json']);
    const paths = startupPaths(files, { delays: ['/assets/main.js', { missing: '/assets/helper.js' }, '/lang/es.json'] });
    assert.deepEqual(paths.map(h => h.unavailable), [false, true, false]);
    assert.equal(startupPaths(files, { module: '/assets/helper.js' })[0].path, '/assets/helper.js');
    assert.deepEqual(startupPaths(files, {}), []);
    for (const item of ['/assets/Main.js', '/assets/old.js', '/lang/xx.json', '/browser.js', { missing: '/assets/old.js' }]) {
        assert.throws(() => startupPaths(files, { delays: [item] }), /missing-startup-file/);
    }
    assert.throws(() => startupPaths(files, { delays: [{ missing: '/lang/es.json' }] }), /invalid-missing-asset/);
});

test('outage URLs serve only pinned site paths and keep worker paths separate', () => {
    const files = new Set(['/tools/fixture.html', '/assets/worker.js']);
    for (const path of files) {
        assert.deepEqual(routePath(path, files), { path, prefix: '' });
        assert.deepEqual(routePath('/outage' + path, files), { path, prefix: '/outage' });
    }
    for (const path of ['/done', '/check', '/browser.js', '/waiting/0', '/resume/0', '/.nojekyll',
        '/assets/Worker.js', '/outage/assets/worker.js', '//assets/worker.js']) {
        assert.equal(routePath('/outage' + path, files), null);
    }
});

test('only serve the bundled font license at its packaged path', () => {
    assert.equal(contentType('/assets/fonts/SOURCE-FONTS-LICENSE.txt'), 'text/plain; charset=utf-8');
    for (const name of ['/notes.txt', '/assets/fonts/notes.txt', '/SOURCE-FONTS-LICENSE.txt', '/other/SOURCE-FONTS-LICENSE.txt', '/assets/fonts/../SOURCE-FONTS-LICENSE.txt']) {
        assert.equal(contentType(name), undefined);
    }
});

test('late simulator opens keep the first driver alive without starting a second one', () => {
    const first = { status: 200, headers: { 'content-type': 'text/html' }, body: 'driver' };
    assert.deepEqual(checkPage('ios', 1, 'driver'), first);
    assert.deepEqual(checkPage('ios', 2, 'driver'), { status: 204 });
    assert.deepEqual(checkPage('ios', 3, 'driver'), { status: 204 });
    for (const visit of [4, 500]) {
        const end = checkPage('ios', visit, 'driver');
        assert.equal(end.status, 409);
        assert.equal(end.headers['content-type'], 'text/plain');
        assert.ok(!end.body.includes('driver'));
    }
    assert.deepEqual(checkPage('android', 1, 'driver'), first);
    assert.deepEqual(checkPage('android', 2, 'driver'), { status: 204 });
    for (const visit of [3, 4, 500]) {
        const end = checkPage('android', visit, 'driver');
        assert.equal(end.status, 409);
        assert.ok(!end.body.includes('driver'));
    }
    for (const engine of ['webkit', 'chromium', 'edge', 'firefox', 'serve']) {
        assert.deepEqual(checkPage(engine, 1, 'driver'), first);
        assert.deepEqual(checkPage(engine, 4, 'driver'), first);
    }
});

test('classify Chrome startup without exposing command output or accepting a failed visit', async () => {
    const detail = 'private-fixture';
    for (const [source, result] of [
        ['device offline', 'device unavailable'],
        ['java.lang.SecurityException', 'permission denied'],
        ['Error type 3', 'activity unavailable'],
        ['cmd: Failure calling service activity', 'activity service'],
        ['more than one device/emulator', 'device selection'],
        ['connection reset by peer', 'transport'],
        ['', 'unclassified']
    ]) {
        const error = { stderr: detail + ' ' + source, stdout: detail };
        assert.equal(launchFailure(error), result);
        assert.equal(launchFailure({ stdout:error.stderr }), result);
        assert.equal(launchFailure({ ...error, killed:true }), 'timeout');
    }
    const refused = new Error(detail);
    refused.stderr = 'Error type 3 ' + detail;
    const calls = [], logs = [];
    const exec = async (name, args) => {
        calls.push(args[2]);
        if (args[2] === 'start') throw refused;
        return { stdout:'' };
    };
    await assert.rejects(launchAndroid(exec, 7777, () => false, message => logs.push(message)), e => e === refused);
    assert.equal(calls.at(-1), 'start');
    assert.equal(calls.length, 3);
    assert.deepEqual(logs, ['Android opening local startup page', 'Android Chrome launch failed: activity unavailable']);
});

test('a deferred script may be requested after the document becomes interactive', async () => {
    const seen = [];
    await waitForHold(3, 3000, async path => {
        seen.push(path);
        return { status: seen.length === 1 ? 409 : 204 };
    });
    assert.deepEqual(seen, ['/waiting/3', '/waiting/3']);
});

test('only the expected acknowledgement can allow an early action', async () => {
    for (const status of [200, 404, 500]) {
        await assert.rejects(waitForHold(1, 3000, async () => ({ status })), /navigation/);
    }
    await assert.rejects(waitForHold(0, 50, async () => ({ status: 409 })), /startup-timeout/);
    await assert.rejects(waitForHold(0, 50, (_, { signal }) =>
        new Promise(resolve => signal.addEventListener('abort', () => resolve({ status: 204 })))), /startup-timeout/);
});

test('a timed-out simulator command can deliver a late visit without duplicate navigations', async () => {
    for (const firstVisit of [75000, 163500, Infinity]) {
        let time = 0;
        const calls = [];
        const start = launchIOS(async attempt => {
            calls.push(attempt);
            throw Object.assign(Error('timeout'), { killed: true });
        }, () => time >= firstVisit, async ms => { time += ms; });
        if (firstVisit === Infinity) await assert.rejects(start, /startup/);
        else await start;
        assert.deepEqual(calls, [1]);
        assert.equal(time, Math.min(firstVisit, 190000));
    }
});

test('a timeout after refusal spends only the remaining visit budget', async () => {
    let time = 0, calls = 0;
    const open = async () => {
        calls++;
        if (calls === 1) throw Error('rejected');
        throw Object.assign(Error('timeout'), { killed: true });
    };
    await assert.rejects(launchIOS(open, () => false, async ms => { time += ms; }), /startup/);
    assert.equal(time, 190000);
    assert.equal(calls, 2);
});

test('a slow cold open can deliver the first visit without a second navigation', async () => {
    let time = 0, visits = 0, calls = 0;
    await launchIOS(async (attempt, timeout = 40000) => {
        calls++;
        time += Math.min(timeout, 75000);
        if (time < 75000) throw Object.assign(Error('timeout'), { killed: true });
        visits++;
    }, () => visits === 1, async ms => { time += ms; }, () => time);
    assert.equal(calls, 1);
    assert.equal(time, 75000);
    assert.equal(visits, 1);
});

test('a stalled cold open uses the existing startup budget and cannot count as a visit', async () => {
    let time = 0, calls = 0;
    await assert.rejects(launchIOS(async (attempt, timeout = 40000) => {
        calls++;
        time += timeout;
        throw Object.assign(Error('timeout'), { killed: true });
    }, () => false, async ms => { time += ms; }, () => time), /startup/);
    assert.equal(calls, 1);
    assert.equal(time, 230000);
});

test('later open attempts retain their deadlines after a slow rejection', async () => {
    let time = 0;
    const limits = [];
    await assert.rejects(launchIOS(async (attempt, timeout = 40000) => {
        limits.push(timeout);
        time += timeout;
        throw Error('rejected');
    }, () => false, async ms => { time += ms; }, () => time), /startup/);
    assert.deepEqual(limits, [120000, 40000, 40000]);
    assert.equal(time, 310000);
});

test('serve only fingerprinted module assets and require the pinned path for a worker', () => {
    const ok = '/assets/shape.ink-D4_uQ-18.mjs';
    const wrong = [
        '/assets/shape.mjs', '/assets/shape-V.mjs', '/assets/.shape-12345678.mjs',
        '/assets/foo..bar-12345678.mjs', '/assets/sub/shape-12345678.mjs',
        '/assets/shape-12345678.mjs.map', '/assets/shape-12345678.mjs?test',
        '/assets/../shape-12345678.mjs', '/files/shape-12345678.mjs',
        '//assets/shape-12345678.mjs', 'https://example.invalid/assets/shape-12345678.mjs'
    ];
    const files = new Set([ok, ...wrong]);
    assert.equal(contentType(ok), contentType('/assets/app.js'));
    assert.equal(workerAsset(ok, files), true);
    assert.equal(workerAsset(ok, new Set()), false);
    for (const path of wrong) {
        assert.equal(workerAsset(path, files), false, path);
        assert.equal(contentType(path), undefined, path);
    }
});

test('the encoder probe only imports a registered worker from the same pinned site', () => {
    const file = '/assets/capture-Kh7E13PR.js';
    const files = new Set([file, '/assets/extra.js', '/assets/page.html']);
    assert.equal(encoderProbe({workers:[file]}, files), null);
    assert.equal(encoderProbe({workers:[file], encoderTrial:file}, files),
        'import "/locales.js";\nimport "/assets/capture-Kh7E13PR.js";\n');
    for (const path of ['/assets/extra.js', '/assets/missing.js', '/assets/page.html', '//else.invalid/script.js', '/assets/*.js', {}, null]) {
        assert.throws(() => encoderProbe({workers:[file], encoderTrial:path}, files), /invalid-encoder-trial/);
    }
    assert.throws(() => encoderProbe({encoderTrial:file}, files), /invalid-encoder-trial/);
});

function heldScript() {
    const file = '/assets/main.js';
    return startupPaths(new Set([file]), { module: file })[0];
}

function response() {
    const stream = new EventEmitter();
    stream.writeHead = code => {
        assert.equal(stream.code, undefined);
        stream.code = code;
        return stream;
    };
    stream.end = () => stream.emit('close');
    return stream;
}

test('a readiness request waits for the resource and cannot itself release it', async () => {
    const slot = heldScript();
    const early = response();
    startupCommand(slot, 'waiting', early);
    assert.equal(early.code, undefined);
    const premature = response();
    startupCommand(slot, 'resume', premature);
    assert.equal(premature.code, 409);
    const pending = holdResponse(slot, response());
    assert.equal(early.code, 204);
    assert.equal(slot.released, false);
    const release = response();
    startupCommand(slot, 'resume', release);
    assert.equal(release.code, 204);
    await pending;
    for (const command of ['waiting', 'resume']) {
        const duplicate = response();
        startupCommand(slot, command, duplicate);
        assert.equal(duplicate.code, 409);
    }
});

test('abandoned waits and disconnected resources do not count', async () => {
    const slot = heldScript();
    const abandoned = response();
    startupCommand(slot, 'waiting', abandoned);
    abandoned.emit('close');
    assert.equal(slot.waiter, undefined);
    const asset = response();
    const pending = holdResponse(slot, asset);
    assert.equal(abandoned.code, undefined);
    asset.emit('close');
    const invalid = response();
    startupCommand(slot, 'resume', invalid);
    assert.equal(invalid.code, 409);
    assert.equal(slot.released, false);
    const next = response();
    startupCommand(slot, 'waiting', next);
    assert.equal(next.code, undefined);
    const request = response();
    holdResponse(slot, request);
    holdResponse(slot, response());
    request.emit('close');
    assert.equal(next.code, 204);
    const release = response();
    startupCommand(slot, 'resume', release);
    assert.equal(release.code, 204);
    await pending;
});
