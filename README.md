# Tool Verify

Run HTML to Markdown from the static snapshot in `site/`. It contains five pages, 37 interface dictionaries, the language list, the publishing marker and 51 assets, including both conversion and rendering workers. The server listens on loopback. The workflow has no deployment step.

Previous release checks are available for [Clip Path Generator](https://github.com/phcode-dev/tool-verify/tree/281136e08750c0ffcbc76d9c873153c0423ed0d4).

Previous snapshots and checks are available for [CSS Clip Path Generator](https://github.com/phcode-dev/tool-verify/tree/f5051cce3c08078b4d3c56025474c14e3dd859c8), [PX to REM](https://github.com/phcode-dev/tool-verify/tree/8b18428649f133838489ead0eadf9acea7a93e60) and [Box Shadow Generator](https://github.com/phcode-dev/tool-verify/tree/e9d5577eccca0c446a1878b36313266e2ca2e39b).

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

Each browser runs 47 checks against the same snapshot.

- Six conversions compare a heading and a relative link across editor input, `.html` files and `.htm` files. They check the result text, filename and UTF-8 download bytes.
- The image and layout checks cover responsive candidates, explicit sources and preservation of text in presentation tables.
- The other checks cover the sample, live edits, keyboard shortcuts, responsive layouts, preview, copy, undo and recovery. A fresh rendering worker reads saved Markdown so the checks can follow heading links and table footnotes and inspect lists, code, images and captions.
- Language checks cover all five published routes and switching a draft to Spanish and Arabic. They compare controls, privacy text and help labels with the page dictionaries.

The driver dispatches DOM events and supplies synthetic files. It captures clipboard writes and the proposed download name and Blob in the page. Native taps, system dialogs, the system clipboard and saving to disk require separate device checks. The snapshot includes the Markdown renderer. It checks related links by destination only.

Recovery checks deliberately make the editor module unavailable, refuse one worker launch, delay a real conversion reply and control individual file reads. Privacy checks inspect masks, local resource timing, policy violations and analytics events in the test page. External requests are restricted by the runner.

Every expected check must pass exactly once. The runner reports totals and a SHA-256 digest of the sorted successful check IDs. The final job compares those summaries with the plan.

The runner checks a digest over the sorted URL paths and file bytes before serving the tool. To update the snapshot, review the public pages and their dependencies, check each file against the approved release build or its deployed URL and update the digest in `verify/snapshot.mjs` together with the reviewed files. Keep only the selected public files and their browser checks in this project.

The snapshot retains the site's asset notices, including [Font Awesome Free](https://fontawesome.com/license/free) and [Bootstrap](https://getbootstrap.com/docs/4.6/about/license/). The bundled Caveat, Montserrat, Plus Jakarta Sans, Source Code Pro and Source Serif 4 fonts are distributed under the [SIL Open Font License](https://openfontlicense.org/open-font-license-official-text/).

The first case delays the application module, checks that the visible label activates the file input and supplies a synthetic selection before releasing the original response. It verifies the result in the same page. This exercises DOM behavior and does not automate an operating-system picker.
