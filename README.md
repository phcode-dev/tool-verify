# Tool Verify

Run the CSS Clip Path Generator from the static snapshot in `site/`. It contains five pages, 37 interface dictionaries, the language list, the publishing marker and 65 assets. The server listens on loopback. The workflow has no deployment step.

Previous release checks are available for [PX to REM](https://github.com/phcode-dev/tool-verify/tree/94df72435a4d04ca07bf40cd160a709b5930cf37).

Previous snapshots and checks are available for [PX to REM](https://github.com/phcode-dev/tool-verify/tree/8b18428649f133838489ead0eadf9acea7a93e60) and [Box Shadow Generator](https://github.com/phcode-dev/tool-verify/tree/e9d5577eccca0c446a1878b36313266e2ca2e39b).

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

Each browser runs 64 checks against the same snapshot.

- Four checks cover first file selection, control availability during startup, navigation without edits and preservation of a photo and shape during a language change.
- Twelve drawing checks cover all six shapes in both preview frames. They compare the expected coordinates with the rendered image, the dots and the CSS sent to the clipboard.
- Twelve interactions cover keyboard movement, dragging, adding and removing points, overlapping dots, minimum and maximum vertex counts, local images, invalid files, clipboard fallbacks, hit areas and narrow layouts.
- Thirty-six language checks use the four translated routes and 32 menu selections. They compare the visible text with the shipped language files, verify that edits survive a language change, exercise the guide and FAQ and measure controls at phone widths.

The browser driver dispatches DOM events. It supplies generated image files, simulates the capture boundary for scripted pointer events and receives clipboard writes in the test page. Native finger input, system dialogs, pointer capture outside the browser and the system clipboard require separate device checks.

Every expected check must pass exactly once. The runner reports totals and a SHA-256 digest of the sorted successful check IDs. The final job compares those summaries with the plan.

The runner checks a digest over the sorted URL paths and file bytes before serving the tool. To update the snapshot, review the public pages and their dependencies, check each file against the approved release build or its deployed URL and update the digest in `verify/snapshot.mjs` together with the reviewed files. Keep only the selected public files and their browser checks in this project.

The snapshot retains the site's asset notices, including [Font Awesome Free](https://fontawesome.com/license/free) and [Bootstrap](https://getbootstrap.com/docs/4.6/about/license/). The bundled Caveat, Montserrat, Plus Jakarta Sans, Source Code Pro and Source Serif 4 fonts are distributed under the [SIL Open Font License](https://openfontlicense.org/open-font-license-official-text/).

The first case delays the application module, checks that the visible label activates the file input and supplies a synthetic selection before releasing the original response. It verifies the result in the same page. This exercises DOM behavior and does not automate an operating-system picker. A separate delayed visit checks shape, frame, point and copy controls before and after startup. Additional cases check navigation with no work and preservation of a photo and edited shape during language changes.
