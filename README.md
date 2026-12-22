# Voice Pearl

A local reading room for pages that were not written to be spoken. Voice Pearl
turns plain text and Markdown into clear speech: LaTeX becomes words, fenced
code stays quiet, and markdown, links, and citations disappear before the
browser voice sees them.

No account, no backend, no API key, no document upload.

**Live:** [voicepearl.vercel.app](https://voicepearl.vercel.app)

- **Landing page:** `/`
- **Reader:** `/reader`

## Run it

```bash
npm install
npm run dev
```

Open the local URL Vite prints (usually `http://localhost:5173`). On Windows,
`run.bat` starts the dev server too.

```bash
npm run lint      # ESLint
npm run build     # type-check and bundle
npm run preview   # serve the production build
```

## What it handles

- **Math** — inline and display LaTeX, fractions, roots, sums, integrals, Greek
  letters, matrices, accents, and common operators. Bare TeX commands are
  converted too.
- **Code** — fenced blocks are skipped by default and can be included from the
  Clean-up panel. Inline code keeps its content.
- **Prose markup** — markdown headings, emphasis, links, lists, tables, HTML
  entities, and footnote markers.
- **Noise** — raw URLs, email addresses, citation brackets, emoji, duplicate
  whitespace, and common abbreviations (`e.g.`, `i.e.`, `Dr.`, `p.m.`).
- **Money and units** — `$30` becomes “30 dollars”, `25%` becomes “25 percent”.
- **Page furniture** — repeated running heads, page numbers, and stray
  emphasis markers are removed or softened before the voice sees them.

The cleaner is a deterministic rule engine in `src/lib/normalize.ts`. It is not
an AI model and it never leaves the page.

## Beyond reading

- **MP3 export** — the download button in the reading bar saves the page as an
  MP3. A neural voice (Kokoro) is generated on your device; browsers cannot
  record their own speech, so a fresh recording is made locally instead. The
  model downloads once (about 90 MB, cached by the browser) and export then
  works offline. Your text never leaves the tab.
- **Scan a page** — drop or choose a photo of a printed page and it is turned
  into editable text by in-browser OCR (Tesseract, loaded from a CDN on first
  use). Images are processed locally. PDFs are still refused.
- **Summary & notes** — picks the strongest sentences and key terms from the
  page itself. It is extractive, not generative: nothing is rewritten and no
  model runs, which keeps it free, instant, and private.
- **Lock-screen controls** — while a page plays, the browser media session
  offers play/pause/skip on lock screens and headsets, and a screen wake lock
  keeps the display awake.

## Documents

The reader starts empty. Drag a file onto the drop target, choose one with the
upload button, paste from the clipboard, or start typing.

Only **`.txt`** and **`.md`** documents are accepted. A photo of a printed page
can be dropped or chosen to scan into text. PDFs and every other format are
refused before they are read. Convert a PDF to plain text first if you need
to listen.

The document lives in `sessionStorage`: a reload in the same tab keeps it, and
closing the tab forgets it. Voice, speed, theme, type, and cleanup choices live
in `localStorage`.

Samples are hidden by default. The empty state offers a “Try a sample” button
when you want one.

## Dictation

The editor includes a microphone button. In browsers that expose the
`SpeechRecognition` API (Chrome, Edge, and Safari), speech is transcribed at the
caret, so you can dictate into existing text. A long dictation restarts after a
pause until you press stop. Firefox does not expose this API today.

Dictation audio is handled by the browser's speech service, which may be in the
cloud. Voice Pearl does not record or store it.

## Voices and the long-utterance fix

Playback uses the browser's Web Speech API. On-device voices synthesize locally.
Some browsers also expose vendor cloud voices; when one of those is selected,
the browser vendor may process the text. The voice card says which kind you
have, and the “How it works” dialog states the same distinction.

Several Chromium voices go silent after roughly fifteen seconds on one long
utterance, which used to swallow the rest of a paragraph. Voice Pearl now splits
speech into short passages, keeps a reference to the active utterance, watches
for stalled progress, and nudges the engine while it speaks. The queue is in
`src/hooks/useSpeech.ts`; chunking is in `src/lib/chunk.ts`.

## Project structure

```text
src/
  components/   reader UI, settings, dialogs
  hooks/        speech, dictation, voices, document, theme
  lib/          cleaner, chunker, file rules, router, samples
  pages/        Landing, ReaderPage, NotFound
  App.tsx       route shell
archive/
  backend-prototype/   the old Gemini experiment, not deployed
```

## Privacy, stated plainly

- There is no server to receive the document.
- Uploaded files are read with the browser's File API.
- The cleaner runs in the tab.
- The only network requests are the static app assets and the Google Fonts
  stylesheet. Optional features fetch their engines on first use: OCR loads
  Tesseract.js, and MP3 export loads a Kokoro voice model from a public CDN.
  Only that code and model are fetched — never your text or images.
- Cloud voices and most dictation services process text or audio outside the
  browser. That is the browser vendor's service, not Voice Pearl's, and the app
  says so in the reader.

## Deploy on Vercel

The app is a static Vite build and needs no environment variables. `vercel.json`
sets the framework, build command, output directory, and a rewrite so `/reader`
resolves to `index.html` on a hard refresh.

```bash
npm i -g vercel
vercel --prod
```

The [GitHub repository](https://github.com/SudiptaSanki/VoicePearl) is already
connected to Vercel, so every push to `main` redeploys automatically.

## The old backend

`archive/backend-prototype/` holds the previous Gemini-based voice chat
prototype. The reader does not call it and no key is required. See its README
before running it.

## License

MIT © Sudipta Sanki. See [LICENSE](LICENSE).
