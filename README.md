# Tool Verify

Run the PX to REM Converter from the static snapshot in `site/`. It contains five pages, 37 interface dictionaries, the language list, the publishing marker and 46 assets. The tool runs on a loopback server. The workflow has no deployment step.

Previous release checks are available for [Aspect Ratio Calculator](https://github.com/phcode-dev/tool-verify/tree/a6591061fed4deb7a0c0c03322f45711ee68bfd0).

The [Box Shadow Generator snapshot and independent tests](https://github.com/phcode-dev/tool-verify/tree/e9d5577eccca0c446a1878b36313266e2ca2e39b) remain available at their tested revision.

## Publishing marker

Every release includes the empty `site/.nojekyll` file from its production build. Copy the entire approved snapshot, including hidden files. The Linux `publishing-marker` step checks the tracked file before installing dependencies. The final evidence check requires that step to pass on the same run. The marker contributes to the snapshot digest and is never served. If it is missing, correct the source build and prepare the snapshot again.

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

Each browser runs 114 checks against the same snapshot.

- Four startup checks delay the matching JavaScript request on seven visits. They cover the first REM edit, edits in both orders, recovery from invalid values and the availability of buttons before and after startup.
- 60 conversions cover both directions, whole and fractional roots, signed and fractional inputs, and values with and without a unit. The checks compare the equation, rounding indicator, derived field, CSS value and copy payload with an independent calculation.
- 14 interactions exercise the type scale, reset and reload, decimal keyboards and digit sets, rounding, invalid input, clipboard recovery, delayed responses, focus and layout.
- 36 language checks cover four translated pages and 32 languages selected on the English page. Test widths include 320, 390, 860, 861 and 1280 CSS pixels.

The tests use a controlled clipboard receiver to inspect writes and exercise denial and delayed responses. They do not test the system clipboard or native permission dialogs. Every expected check must pass exactly once. The runner reports totals and a SHA-256 digest of the sorted successful check IDs. The final job compares those summaries with the plan.

The runner checks a digest over the sorted URL paths and file bytes before serving the tool. To update the snapshot, review the public pages and their dependencies, check each file against the approved release build or its deployed URL and update the digest in `verify/snapshot.mjs` together with the reviewed files. Keep only the selected public files and their browser checks in this project.

The snapshot retains the site's asset notices, including [Font Awesome Free](https://fontawesome.com/license/free) and [Bootstrap](https://getbootstrap.com/docs/4.6/about/license/). The bundled Caveat, Montserrat, Plus Jakarta Sans, Source Code Pro and Source Serif 4 fonts are distributed under the [SIL Open Font License](https://openfontlicense.org/open-font-license-official-text/).
