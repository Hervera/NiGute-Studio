# NiGute Post Studio

A studio for social media images that runs in your browser. Use it in either of two ways:

- As a web application: `npm install`, then `npm run dev`. It opens at http://localhost:5173.
- As one file: open NiGute.html in a desktop browser. No installation or network required.

Both have the same features and export the same pictures. The draft stays in local storage when supported. Eleven font families are bundled in the file; Georgia and the other device fonts depend on your computer.

Edit the first example or choose New. Select body text and choose Emphasis or Highlight. Select the same inner text again to remove formatting. Use *emphasis* and ==highlight== on individual lines without nesting. Restore example resets everything.

## Moving your work to the web application

A browser keeps data separately for each address, so work done in NiGute.html does not appear at http://localhost:5173 by itself. To move it:

1. Open NiGute.html from the same place as always, in the same browser. Use the current version of the file: older ones have no Data button.
2. Press Data, then Export Studio Data. This saves NiGute-studio-data-(date).json.
3. Open the web application, press Data, then Import Studio Data, and choose that file.
4. Compare what is in the file with what is there now, then press Replace my data.

The file holds the draft, custom templates, favourites, brand settings, accounts, signature settings, safe-area sizes and logo. The whole file is checked before the summary appears. If any part is missing or not valid, nothing is imported and the message names it. Importing replaces everything and does not merge. Undo brings back only the draft, so export first if you want to keep the rest. The export itself changes nothing.

The port is part of the address: localhost:5173, localhost:4173 (npm run preview) and a deployed site each keep their own data. The same file also works as a backup.

## Templates

Templates opens the gallery: search, filter, star, preview with the example or your own text, and apply. Applying a template changes the look and keeps your words. Fields the new template does not show are listed under the editor and return when you switch back. Example text is used only when you choose Use with example text. Duplicate, rename and delete your own templates there too. The buttons under the preview change only the colours.

- Paper, Lagoon, Blush, Midnight: the original designs, unchanged
- Minimal: plain text with an optional author header
- Midnight Bold: large type for 5–30 words
- Discovery: a category label and one fact
- Notebook: ruled page with checklists, bullets or numbers
- Editorial: magazine type for stories and quotations
- Numbers: one to four statistics in four arrangements

In the body and in the main field of the newer templates, [lime:words], [teal:words], [white:words] and [charcoal:words] colour a phrase and \_\_words\_\_ draws an underline by hand. The buttons above the field add both. If a chosen word colour is hard to read, a note says so and offers Use readable word colours; nothing changes until you press it.

## Platforms and signatures

Pick a platform above the preview; it is separate from the template. Stories and TikTok can show guides for the areas each app covers. The guides are adjustable approximations, sit above the preview and are never exported. Fit content within safe areas moves and fits the text to clear them. A post keeps at least 360 × 480 px between the guides and the padding: a guide cannot be made larger than that allows, and impossible sizes saved earlier are reported and left out of the fit.

Phone-size preview shows the post 390 px wide, as on a typical phone, with the size of its smallest text. It never changes the export.

## Signatures

Under Content, Signature, choose whose account signs the post: Instagram, TikTok, LinkedIn, X, the website, or your own text. This is separate from the output format, so it never changes the size, safe areas or content. Automatic, the default, follows the format. Typing a username makes it Custom and keeps the icon; older drafts with a username of their own open as Custom.

Show sets the style: username, website, logo or platform icon, the useful combinations of them, a row of social icons with the website, custom text, or nothing. The icon row can leave out platforms and change their order. A close-up under the controls is cut from the real preview.

Icon settings hold colour, size, spacing, vertical alignment and opacity. Icons use their original brand colours by default: blue for LinkedIn and black or white for the others, switching to black or white where a colour would be lost on the background. The username keeps the template's colour. A colour chosen earlier is kept. A custom colour applies to Instagram and the website globe; the others stay black or white.

The right colour does not by itself make a logo approved for use. TikTok asks for written permission before its logo is used, and the other owners have rules of their own: see icons/README.md.

Set the saved accounts, your display name and your logo under Style, Brand and signatures. The addresses there are for reference and are never drawn. The NiGute icon is included as the logo; replace it with your own, or remove it, there. Content that would run into a logo in the corner starts below it.

Platforms, in the header, exports one ZIP with a picture for each platform you tick (NiGute-instagram.png and so on), each with that platform's saved account. Keep the current dimensions, or give each platform its own: a format already made for the platform keeps its size, X uses the current size, and TikTok and Stories are always fitted to their safe areas. All pictures are checked first. Anything that would be cut off, or a missing username, website or logo, stops the export and is listed. The draft and its undo history do not change. A signature icon or logo that would be cut off stops every kind of export: PNG, batch and ZIP.

## Batch

Batch accepts 1–50 objects. The original templates need a body; the others need any text they show. Fields: title, intro, body, closing, handle, category, author, source, date, pageNumber, before, after, items (text, or {"text", "done"}) and statistics ({"prefix", "value", "suffix", "label", "detail"}). Fields you leave out stay empty. A list holds up to 12 items; statistics are limited to what the chosen arrangement shows: 1 for one large number, 2 for before and after, 4 otherwise. The whole file is checked first. If anything is wrong, nothing is exported and the message names the post and the field. Text made only of formatting marks, such as *, counts as wrong, and so does null. Fields the template does not show are listed after the export, as are before and after labels without a comparison to show them in. Download a sample for the current template and arrangement inside Batch. All images use the current style and format.

## Style

The Style tab sets font, size, weight, colour, spacing and alignment separately for the headline, introduction, body, closing line and signature. Emphasis has its own font, size, weight, italic, letter spacing and colour, or can inherit its typography from the body. Only weights and styles a font really has are offered. Smart-fit slightly reduces text to avoid stray words and shrinks long posts to fit; turn it off to keep your exact sizes. Save your own templates under Templates. Undo with Ctrl/Cmd+Z.

## Development

Use Node 24 or newer.

| Command | What it does |
|---|---|
| `npm install` | Installs the dependencies |
| `npm run dev` | Starts http://localhost:5173, opens the browser and applies changes as you save |
| `npm run build` | Checks the types and writes the production application to dist/ |
| `npm run preview` | Serves dist/ at http://localhost:4173 |
| `npm run build:offline` | Checks the types and writes NiGute.html, with fonts, icons and logo inside |
| `npm test` | Unit tests. They also read NiGute.html, so run build:offline first |
| `npm run test:browser` | Browser tests of NiGute.html, with the network off |
| `npm run test:web` | The same tests against dist/ and the development server |
| `npm run test:builds` | Compares PNG exports of all three, and moves studio data between them |
| `npm run examples`, `npm run sheets` | Draw examples/ and the signature sheets from NiGute.html |

The development server listens on this computer only. To use another port, run `PORT=3000 npm run dev` or put `PORT=3000` in a file named .env.local. If the port is taken the server stops and says so, because another port would show an empty studio.

NiGute.html is committed so that it can be used without installing anything. Run build:offline and commit the result whenever src/ or fonts/ changes. dist/ and node_modules/ are not in Git.

### Deploying later

dist/ is a static site: any web server can serve its contents, at the root of an address such as studio.nigute.com or in a folder of one. It needs no settings for the address and makes no requests to other sites. Keep font-licences.txt with it, as the font licence requires.

### Tests

Browser tests drive an installed Google Chrome. BROWSER=firefox or BROWSER=webkit runs them in Playwright's own builds of those (npx playwright-core install firefox webkit). Build what you test first. On a Mac, WebKit ignores clicks while the display sleeps. All but test-browser.mjs turn off Chrome's GPU drawing, which can round a few pixels differently from one drawing to the next.

In tests/, test-review.mjs and test-review-browser.mjs hold regressions found in review. test-signature.mjs and test-signature-browser.mjs cover signatures, platform exports and the second review. test-data.mjs and test-builds-browser.mjs cover studio data and the three builds.

To add a template, describe its fields and order as a kind in src/model/templates.ts, then its design and example in a designs file. Layout, drawing, the editor, batch and the gallery follow from that.

### Files

- index.html, vite.config.js: the web application's page and its Vite settings
- src/main.tsx, app.tsx, style.css: the entry point, the editor and its styles
- src/components/: the parts of the editor
  - content-panel.tsx, style-panel.tsx, signature-panel.tsx: the Content and Style tabs
  - gallery.tsx, platform-bar.tsx: template gallery; formats and safe areas
  - platform-export.tsx, data-panel.tsx: the Platforms and Data windows
  - controls.tsx, platform-icon.tsx: shared controls
- src/model/: what a post is, without drawing it
  - post.ts, content.ts: post model, the original designs, linked settings; which text a post draws
  - templates.ts, design-kit.ts, designs-simple.ts, designs-rich.ts: template registry and the newer designs
  - normalize.ts: validation of stored posts, draft migration
  - platforms.ts, kit.ts, logo.ts: formats and safe areas; signatures and brand settings; the NiGute icon
  - social.ts: accounts, icon artwork and its colour rules
  - batch.ts, outputs.ts: batch entries; one post for several platforms
- src/canvas/: how a post is drawn
  - render.ts: paints a post for the preview, PNG and batch
  - layout.ts, measure.ts: wrapping, smart-fit and text measurement
  - font-list.ts, fonts.ts: the fonts, and the weights and styles each one really has; loading them
  - texture.ts, highlight.ts, noise.ts: seeded paper and highlighter rendering
  - decor.ts, contrast.ts: rules, hand-drawn marks, icons and logo; legibility of coloured words
- src/lib/: storage.ts, studio-data.ts, history.ts, files.ts: local storage, its export and import, undo and redo, saving files
- scripts/: the offline build, the font notice and the example pictures
- fonts/, icons/, examples/: bundled fonts, icon sources, pictures

tests/fixtures/approved-paper.png is the approved Paper design. The browser test compares the app with it pixel by pixel, which expects the same text rendering as Chrome on macOS.

Merriweather Display is Merriweather with its optical size axis, which the browser sets from the font size. Do not fix that axis: text drawn at 88px uses 88, not the 144 maximum.

Bundled fonts are in fonts/ under the SIL Open Font License 1.1; see fonts/licenses. The NiGute icon belongs to NiGute. The platform logos are trademarks of their owners; icons/README.md lists their sources and rules.
