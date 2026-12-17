# UUID Generator verification

With Node 24, run `npm ci`, `npx playwright install chromium` and `npm test`. The runner serves the pinned snapshot on loopback. It holds the generator module and two dictionary responses to test the first batch, language changes and copy feedback during startup.

Checks cover version and variant bits, count validation, case and separator options, clear and copy actions, active results during language changes, narrow layouts, and translated guide and FAQ controls. The driver uses DOM controls inside a separate frame. It simulates clipboard outcomes and hides the UUID shortcut for one test using the browser's own random bytes. It does not read the system clipboard or emulate native touch gestures. Only counts and a fingerprint of the executed checks appear in successful reports.
