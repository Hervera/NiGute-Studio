# NiGute Post Studio

Open NiGute.html in a desktop browser. No installation or network required. The draft stays in local storage when supported. Nine font families are bundled in the file; Georgia and the other device fonts depend on your computer.

Edit the first example or choose New. Select body text and choose Emphasis or Highlight. Select the same inner text again to remove formatting. Use *emphasis* and ==highlight== on individual lines without nesting. Restore example resets everything. Batch accepts 1–50 objects with body and optional title, intro, closing, handle. Download sample JSON inside Batch. All images use the current theme and format.

The Style tab sets font, size, weight, colour, spacing and alignment separately for the headline, introduction, body, closing line and signature. Emphasis has its own font, size, weight, italic, letter spacing and colour, or can inherit its typography from the body. Only weights and styles a font really has are offered. Smart-fit slightly reduces text to avoid stray words and shrinks long posts to fit; turn it off to keep your exact sizes. Save your own templates under Templates. Undo with Ctrl/Cmd+Z.

## Development

Use Node 24+ and npm install, then npm run build. Open NiGute.html. Run npm run dev to rebuild when files change and refresh the page manually. npm test checks the built script, mock canvas layouts and ZIP creation.

npm run test:browser drives the built file in an installed Google Chrome. Build first.

- main.tsx, style-panel.tsx, controls.tsx, style.css: the React editor
- post.ts: post model, templates, linked settings, draft migration
- font-list.ts: the fonts, and the weights and styles each one really has
- fonts.ts, measure.ts, layout.ts: font loading, text measurement, wrapping and smart-fit
- texture.ts, highlight.ts, noise.ts: seeded paper and highlighter rendering
- contrast.ts: highlighted text legibility
- render.ts: paints a post for the preview, PNG and batch
- storage.ts, history.ts: local storage, undo and redo
- build.mjs: bundles everything into one HTML file

fixtures/approved-paper.png is the approved Paper design. The browser test compares the app with it pixel by pixel, which expects the same text rendering as Chrome on macOS.

Merriweather Display is Merriweather with its optical size axis, which the browser sets from the font size. Do not fix that axis: the approved headline is drawn at 88, not at the 144 maximum.

Bundled fonts are in fonts/ under the SIL Open Font License 1.1; see fonts/licenses.
