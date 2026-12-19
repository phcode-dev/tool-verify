# Tool Verify

This snapshot tests XML Formatter on a loopback server. The 93 files under `site/` include the empty publishing marker. There is no deployment step.

Use Node 24. Run `npm ci`, `npx playwright install chromium` and `npm test`. The runner checks the pinned paths and bytes before serving the snapshot. Every planned check must pass exactly once on each browser.
