# Tool Verify

Run the browser checks for the static tool in `site/`. The workflow checks the bundled pages on desktop and in iPhone Simulator Safari and Android Emulator Chrome. It uses a loopback server and makes no deployment.

## Try it locally

Use Node 24 and npm.

```sh
npm ci --ignore-scripts
npx playwright install chromium
npm test
```

Run `npm run serve` to open the tool at the printed local address. Use `node verify/run.mjs firefox` or `node verify/run.mjs webkit` with the matching browser installed.

The first run uses a small demonstration page to check the runner, result validation and log handling. Each browser must report all requested widths. Any missing, duplicate, failed or skipped case fails verification.
