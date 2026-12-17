# HTML Formatter verification

Use Node 24. Run `npm ci`, install Playwright Chromium and run `npm test`. The runner serves the pinned build on loopback. It holds the application, the editor download and one language bundle separately to test initial interactions.

The checks compare formatted text, advisory behavior and generated file contents, exercise correction and clearing, and follow the Preview button to HTML Viewer. They also check translated feedback and independent guide and question controls.

Inputs and clicks are synthetic DOM actions. The checks inspect the proposed filename and file bytes before a native save dialog. They leave the system clipboard alone. The viewer check observes the sandboxed frame, its supplied document and its loaded status.
