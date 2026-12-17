# Lorem Ipsum Generator verification

Run `npm ci`, install Playwright Chromium and run `npm test` with Node 24. The runner serves the pinned site on loopback. It delays three individual responses to exercise first use and language changes during startup.

The checks cover output shape and counts, validation, language switching, clipboard outcomes, translated control names, help and narrow layouts. They drive browser DOM controls and simulate clipboard outcomes inside an isolated frame. They do not read the system clipboard or emulate native touch gestures. Reports contain case counts and a fingerprint of successful checks.
