# Tool Verify

Run [Box Shadow Generator](https://phcode.dev/tools/box-shadow-generator.html) from the static snapshot in `site/`. Its five pages, translations and assets were fetched from the public site. The tool runs on a loopback server. The workflow has no deployment step.

## Try it locally

Use Node 24 and npm.

```sh
npm ci --ignore-scripts
npx playwright install chromium
npm test
```

Run `npm run serve` to try the tool at the printed address. For other desktop engines, install the matching Playwright browsers and run `node verify/run.mjs firefox` or `node verify/run.mjs webkit`.

## Check the snapshot

[Verify](https://github.com/phcode-dev/tool-verify/actions/workflows/verify.yml) runs on pushes to main. To repeat a check for the same snapshot, choose **Run workflow** on main. It tests only the files at the selected revision.

- macOS runs WebKit and iPhone Simulator Safari.
- Windows runs Edge.
- Linux runs Chromium, Firefox and Android Emulator Chrome.
- A final job checks that each browser reported the expected results and that the run produced no artifacts.

Each browser runs 146 checks against the same snapshot.

- 96 combinations exercise horizontal and vertical offsets, blur, spread, opacity and inset. Each compares the controls, generated CSS, rendered shadow and text sent to the clipboard.
- 14 interactions cover presets, editing and removing layers, boundaries, preview contrast, language changes, copying, recovery from errors and repeat events.
- 36 language checks cover four translated pages and 32 languages selected in the English page. Layout checks include English and use frame widths of 320, 366, 390, 860, 861 and 1280 CSS pixels.

The tests use a controlled clipboard receiver to inspect writes and exercise denial and delayed responses. They do not test the system clipboard or native permission dialogs. Every expected check must pass exactly once. The runner reports totals and a SHA-256 digest of the sorted successful check IDs. The final job compares those summaries with the plan.

The runner checks a digest over the sorted URL paths and file bytes before serving the tool. To update the snapshot, review the public pages and their dependencies, verify each file against its public URL and update the digest in `verify/snapshot.mjs` together with the reviewed files. Keep only the selected public files and their browser checks in this project.

The snapshot retains the site's asset notices, including [Font Awesome Free](https://fontawesome.com/license/free) and [Bootstrap](https://getbootstrap.com/docs/4.6/about/license/). The bundled Caveat, Montserrat, Plus Jakarta Sans, Source Code Pro and Source Serif 4 fonts are distributed under the [SIL Open Font License](https://openfontlicense.org/open-font-license-official-text/).
