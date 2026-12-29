# NiGute Post Studio

Open NiGute.html in a desktop browser. No installation or network required. The draft stays in local storage when supported. Fonts depend on your device.

Edit the first example or choose New. Select body text and choose Emphasis or Highlight. Select the same inner text again to remove formatting. Use *emphasis* and ==highlight== on individual lines without nesting. Restore example resets everything. Batch accepts 1–50 objects with body and optional title, closing, handle. Download sample JSON inside Batch. All images use the current theme and format.

## Development

Use Node 24+ and npm install, then npm run build. Open NiGute.html. Run npm run dev to rebuild when files change and refresh the page manually. npm test checks the built script, mock canvas layouts and ZIP creation.

main.tsx contains the React editor. render.ts handles layout and canvas painting. style.css styles the editor. build.mjs bundles everything into one HTML file.
