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

The v7.0 interface was reworked after reading publicly documented de-AI design rules, component conventions and product layout principles. No third-party page templates, images, code, icon files or fonts were copied; the page ships no web fonts and loads no assets from these sites. The complete mapping from rules to tokens is in `docs/DESIGN-SYSTEM.md`.

De-AI and interface-craft references:

- Hallmark (anti-AI-slop design skill): https://github.com/Nutlope/hallmark — gates: https://github.com/Nutlope/hallmark/blob/main/skills/hallmark/references/gates.md
- Taste Skill 2.6: https://github.com/Leonxlnx/taste-skill
- Jakub's Skills (better-ui, better-typography, better-colors, better-motion): https://github.com/jakubkrehel/skills
- UI/UX Pro Max: https://github.com/nextlevelbuilder/ui-ux-pro-max-skill

Component and design-system references:

- shadcn/ui: https://ui.shadcn.com/docs/theming
- 21st.dev quality guidelines: https://help.21st.dev/publishing/quality-guidelines
- v0 Design Systems: https://v0.app/docs/design-systems-2
- Vercel Web Interface Guidelines: https://github.com/vercel-labs/web-interface-guidelines
- Geist: https://vercel.com/geist/introduction

Product layout references:

- Linear — A calmer interface for a product in motion: https://linear.app/now/behind-the-latest-design-refresh
- Notion: https://www.notion.com/
- Readwise Reader: https://readwise.io/read

The earlier “editorial print” references used by v5.1–v5.2 (La Libre, Mediapart, FrameWorks, Arc, Amsterdam Canals) and the v6.0 references (Stripe Press, Radix Themes) are superseded by the v7.0 redesign and remain documented in git history. The 24×24 line icons in `src/template.html` and `src/js/*.js` are drawn for this project; no icon-library files are bundled.

## Project license

The project's own source code does not currently carry an open-source license. Add a `LICENSE` file (for example MIT) before publishing if that is your intent.
