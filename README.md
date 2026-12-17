# Browser verification for Word to Markdown

The runner serves this tool’s static browser assets. Run npm ci and install the Playwright browsers, then run npm test. The complete workflow covers Chromium, Firefox, Edge, WebKit, iOS Simulator Safari and Android Emulator Chrome.

The example DOCX is generated in memory. Read it on all five search pages and compare the Markdown download and suggested name with the visible result.

The first case delays the application module, checks that the visible label activates the file input and supplies a synthetic selection before releasing the original response. It verifies the result in the same page. This exercises DOM behavior and does not automate an operating-system picker.
