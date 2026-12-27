# Third-party notices

## pdf.js 3.11.174

- Project: Mozilla pdf.js — https://github.com/mozilla/pdf.js
- Version: 3.11.174 (legacy build)
- Files bundled into this repository:
  - `vendor/pdf.min.js` (copied into the built page)
  - `vendor/pdf.worker.min.js` (copied into the built page as an inline text block, instantiated as a Blob worker)
- License: Apache License 2.0. The full license text is in `vendor/pdfjs-LICENSE.txt`; the upstream copyright/license header is retained at the top of both minified files.
- Use: local PDF parsing and the PDF-link fallback. pdf.js is not modified except for being bundled into the single-file distribution.

No npm runtime packages are bundled. External academic APIs, Google Translate, Jina Reader and any model endpoint configured by the user are contacted at runtime and are not part of this repository.

## Design references

The v6.0 interface was informed by publicly documented product and editorial design principles; no third-party page templates, images, code or proprietary fonts were copied. The page ships no web fonts and loads no assets from these sites.

- Linear — A calmer interface for a product in motion: https://linear.app/now/behind-the-latest-design-refresh
- Notion: https://www.notion.com/
- Readwise Reader: https://readwise.io/read
- Stripe Press: https://press.stripe.com/
- Radix Themes: https://www.radix-ui.com/themes
- Vercel Geist: https://vercel.com/geist/introduction

The earlier “editorial print” references used by v5.1–v5.2 (La Libre, Mediapart, FrameWorks, Arc, Amsterdam Canals) are superseded by the v6.0 redesign and remain documented in git history.

## Project license

The project's own source code does not currently carry an open-source license. Add a `LICENSE` file (for example MIT) before publishing if that is your intent.
