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

The interface was informed by editorial design patterns in the following public case studies; no third-party page templates, images or proprietary fonts were copied:

- La Libre design guidelines — https://dossiers.lalibre.be/tools-design/marque-lalibre.html
- Mediapart on Fonts In Use — https://fontsinuse.com/uses/74911/mediapart
- FrameWorks research institute on Constructive — https://www.constructive.co/case-study/frameworks-research-institute-website-design/
- Arc — Our Design — https://arcmag.org/our-design/
- Amsterdam Canals on Fonts In Use — https://fontsinuse.com/uses/37813/amsterdam-canals-website

## Project license

The project's own source code does not currently carry an open-source license. Add a `LICENSE` file (for example MIT) before publishing if that is your intent.
