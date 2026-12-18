# Tool Verify

This snapshot runs the CSS Flexbox Generator on a loopback server. The 90 files in `site/` include five pages, 37 interface dictionaries, the language list, 46 assets and the empty publishing marker. The workflow has no deployment step.

Previous release checks are available for [Remove Duplicate Lines](https://github.com/phcode-dev/tool-verify/tree/3c0739c225aebd9908551793d2976967b85dfdeb) and [JPG to PNG](https://github.com/phcode-dev/tool-verify/tree/5b7b7c3e49e8f0167893814a25da7b45e03d3f13).

The [Box Shadow Generator snapshot and independent tests](https://github.com/phcode-dev/tool-verify/tree/e9d5577eccca0c446a1878b36313266e2ca2e39b) remain available at their tested revision.

## Try it locally

Use Node 24 and npm.

```sh
npm ci --ignore-scripts
npx playwright install chromium
npm test
```

Run `npm run serve` to try the generator at the printed address. For other desktop engines, install the matching Playwright browsers and run `node verify/run.mjs firefox` or `node verify/run.mjs webkit`.

## Browser coverage

[Verify](https://github.com/phcode-dev/tool-verify/actions/workflows/verify.yml) runs on pushes to main. To repeat a check for the same snapshot, choose **Run workflow** on main. It tests only the files at the selected revision.

- macOS runs WebKit and iPhone Simulator Safari.
- Windows runs Edge.
- Linux checks the publishing marker and runs Chromium, Firefox and Android Emulator Chrome.
- A final job checks that each browser reported the expected results and that the run produced no artifacts.

Each browser runs 209 checks against the same snapshot.

- Three fresh visits hold the generator module while a visitor edits the gap with both the slider and the number field. The checks reverse the order of those edits, change the layout and preview width, and test form submission and the availability of Copy CSS and Reset.
- Fourteen journeys cover the example, reset, gap limits, the spacing guide, a pasted rule in a separate stylesheet, clipboard recovery, delayed replies, scrolling in both reading directions, and language changes. They cover all five page addresses and 37 interfaces. Narrow and wide views include fractional widths around the point where the panes stack.
- The 192 layouts combine two directions, two wrapping choices, six justification values, four alignments and two gaps. Each check inspects the six declarations, compares the copied text with the displayed CSS and measures all three items against a separate flex container built from the chosen values.

The browser driver activates controls programmatically. A controlled clipboard receiver inspects writes and simulates denial and delayed responses. Native taps, the system clipboard and permission dialogs are outside these checks.

## Review the results

Every expected check must pass exactly once. The runner reports totals and a SHA-256 digest of the sorted successful check IDs. The final job compares those summaries with the plan.

The runner checks a digest over the sorted URL paths and file bytes before serving the tool. To update the snapshot, review the public pages and their dependencies, check each file against the approved release build or its deployed URL and update the digest in `verify/snapshot.mjs` together with the reviewed files. Keep only the selected public files and their browser checks in this project.

The snapshot retains the site's asset notices, including [Font Awesome Free](https://fontawesome.com/license/free) and [Bootstrap](https://getbootstrap.com/docs/4.6/about/license/). The bundled Caveat, Montserrat, Plus Jakarta Sans, Source Code Pro and Source Serif 4 fonts are distributed under the [SIL Open Font License](https://openfontlicense.org/open-font-license-official-text/).
