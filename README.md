# Tool Verify

Run Remove Duplicate Lines from the static snapshot in `site/`. The loopback server serves five language pages, 37 language bundles, the language menu and the assets needed by the tool. The workflow has no deployment step.

Earlier checks for [CSS Flexbox Generator](https://github.com/phcode-dev/tool-verify/tree/0fbdcc67649546e80b5612ed8ffadf18cb60a87d) remain available.

## Try it locally

Use Node 24 and npm.

```sh
npm ci --ignore-scripts
npx playwright install chromium
npm test
```

Run `npm run serve` to try the tool at the printed address. For other desktop engines, install the matching Playwright browsers and run `node verify/run.mjs firefox` or `node verify/run.mjs webkit`.

## Check the snapshot

[Verify](https://github.com/phcode-dev/tool-verify/actions/workflows/verify.yml) runs on pushes to main. Choose **Run workflow** on main to repeat a check at that revision.

- macOS runs WebKit and iPhone Simulator Safari.
- Windows runs Edge.
- Linux runs Chromium, Firefox and Android Emulator Chrome.
- A final job compares each browser’s results and checks that the run produced no artifacts.

Each browser runs 46 checks against the same snapshot.

- 24 combinations cover text entry and files, both case settings, LF, CR and CRLF separators, and lists with and without a final line break. Explicit expected lines check the first spelling, order, whitespace, empty lines and counts. The checks compare clipboard text, filenames and UTF-8 download bytes.
- 22 scenarios cover actions before startup, delayed translations, editing and recovery, the example and guide, Unicode, file size limits, invalid files, out-of-order reads, local processing, layout and language changes. The five published pages share the checks for the other 32 interface languages. English, Arabic, Malayalam and Spanish include target sizes and editor alignment at eight widths from 320 to 1366 CSS pixels.

The checks activate the file label and supply synthetic browser files. The driver observes clipboard writes and reads the Blob linked by each download. Selected checks simulate failures and delayed reads. The browser driver uses programmatic interactions. System dialogs, the operating system clipboard, saved files on disk and physical taps need separate checks.

Every expected ID must pass exactly once. The runner reports totals and a SHA-256 digest of the sorted successful IDs. The final job compares those summaries with the plan.

The runner checks a digest over sorted URL paths and file bytes before serving the tool. When updating the snapshot, review the pages, dependencies and empty publishing marker together. Update the digest in `verify/snapshot.mjs` and the delayed resource paths in `verify/plan.js` to match the reviewed files.

The snapshot retains the site’s asset notices, including [Font Awesome Free](https://fontawesome.com/license/free) and [Bootstrap](https://getbootstrap.com/docs/4.6/about/license/). The bundled Caveat, Montserrat, Plus Jakarta Sans, Source Code Pro and Source Serif 4 fonts use the [SIL Open Font License](https://openfontlicense.org/open-font-license-official-text/).
