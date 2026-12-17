# Tool Verify

Run the Aspect Ratio Calculator from the static snapshot in `site/`. It contains five pages, 37 interface dictionaries, the language list, the publishing marker and 65 assets. The server listens on loopback. The workflow has no deployment step.

Previous snapshots and checks are available for [HTML Formatter](https://github.com/phcode-dev/tool-verify/tree/5c7d9530e47337de3709a94f477ffc41fc85ced4), [CSS Clip Path Generator](https://github.com/phcode-dev/tool-verify/tree/f5051cce3c08078b4d3c56025474c14e3dd859c8), [PX to REM](https://github.com/phcode-dev/tool-verify/tree/8b18428649f133838489ead0eadf9acea7a93e60) and [Box Shadow Generator](https://github.com/phcode-dev/tool-verify/tree/e9d5577eccca0c446a1878b36313266e2ca2e39b).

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

- Sixty calculations start with typed dimensions, a preset, a JPEG, a PNG or a WebP. For three proportions, the checks edit each side, compare exact and rounded results and inspect the preview and both clipboard values.
- Seventeen interactions cover localized digits in all four fields, swapping and resetting, limits, invalid input, JPEG rotation, the bounds and corner colors of PNG and WebP images in all eight EXIF orientations, photo replacement, delayed reads, clipboard recovery, focus order, responsive layout and local image handling.
- Thirty-six language switches keep a photo, a rounded size and a file error open. The checks compare labels with page dictionaries, toggle the guide and FAQ, measure seven viewport widths and follow the four translated routes after reset.

The browser driver dispatches DOM events, generates example files and intercepts clipboard writes. It simulates file size at the 50 MiB boundary. The image dimensions come from encoded files. Native keyboard and touch input, operating system dialogs and the system clipboard need separate checks.

Every expected check must pass exactly once. The runner reports totals and a SHA-256 digest of the sorted successful check IDs. The final job compares those summaries with the plan.

The runner checks a digest over the sorted URL paths and file bytes before serving the tool. To update the snapshot, review the public pages and their dependencies, check each file against the approved release build or its deployed URL and update the digest in `verify/snapshot.mjs` together with the reviewed files. Keep only the selected public files and their browser checks in this project.

The snapshot retains the site's asset notices, including [Font Awesome Free](https://fontawesome.com/license/free) and [Bootstrap](https://getbootstrap.com/docs/4.6/about/license/). The bundled Caveat, Montserrat, Plus Jakarta Sans, Source Code Pro and Source Serif 4 fonts are distributed under the [SIL Open Font License](https://openfontlicense.org/open-font-license-official-text/).

The first case delays the application module, checks that the visible label activates the file input and supplies a synthetic selection before releasing the original response. It verifies the result in the same page. This exercises DOM behavior and does not automate an operating-system picker.
