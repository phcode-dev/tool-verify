# Tool Verify

Run the current tool on a loopback server. The runner checks each file in `site/`, including the empty publishing marker. See `verify/plan.js` for the page and test cases. This workflow does not deploy the site.

Use Node 24. Run `npm ci`, `npx playwright install chromium` and `npm test`. The runner checks the pinned paths and bytes before serving the snapshot. Every planned check must pass exactly once on each browser.
