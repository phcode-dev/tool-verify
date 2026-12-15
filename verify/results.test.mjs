import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluate, browserMatches } from './results.mjs';
import { cases } from './plan.js';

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

test('require the intended browser family', () => {
    assert.equal(browserMatches('android', 'Android Chrome/1 Mobile Safari/1'), true);
    assert.equal(browserMatches('ios', 'iPhone AppleWebKit/1 Mobile/1 Safari/1'), true);
    assert.equal(browserMatches('ios', 'Macintosh AppleWebKit/1 Safari/1'), false);
    assert.equal(browserMatches('android', 'Windows Chrome/1 Safari/1'), false);
    assert.equal(browserMatches('edge', 'Windows Chrome/1 Safari/1'), false);
});

import { startupButton } from './android.mjs';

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
