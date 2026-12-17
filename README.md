# CSS Animation Generator browser checks

Run `npm ci`, install Playwright browsers and use `npm test`. The workflow checks Chromium, Firefox, Edge, WebKit, iOS Simulator Safari and Android Emulator Chrome. It verifies the static files and the publishing marker before accepting a result.

The browser compares the actual preview with the CSS applied in a separate shadow root. A controlled media change tests the reduced motion branches without changing device settings. Clipboard errors and blocked windows are simulated. For a successful handoff a blank browsing context receives the project, navigates to the editor and verifies the example survives an edit and reload while the ordinary draft stays intact.

The runner serves reviewed files on loopback. It delays the first module request and checks that controls stay disabled until ready. Logs contain case totals and fingerprints.
