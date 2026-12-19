# Changelog

## 1.3.1 - Security update - 2026-12-18

- Enforced HTTPS and refused redirects for the optional private Persian speech service; removed build-time service credentials from the packages.
- Added optional Firefox data permissions for online features; offline reading does not require those permissions.
- Published [Chrome and Firefox ZIPs in the Dastresa organization](https://github.com/Dastresa/Dastresa/releases/tag/v1.3.1). Browser store listings are separate.

## 1.3.0 — Persian Neural TTS & Gapless Reading — 2026-12-12

### Text-to-Speech & Audio Pipeline
- **Persian Neural TTS integration** with configurable endpoint and credentials via `.env.local` / `secrets` storage (no hardcoded secrets)
- **Time-based lookahead pipeline (`TtsPipeline`)** with `TARGET_AHEAD_SEC` prefetching, `AudioContext` gapless scheduling, and leading/trailing silence trimming
- **Mixed Persian/English chunking (`tts-text.ts`)** keeping short Latin terms inline and routing longer English phrases to browser `SpeechSynthesis`
- **Persistent IndexedDB LRU audio cache** (`sha256` key, no raw text stored, 500 entries / 50 MB / 30-day TTL) + smart prewarm on toolbar open
- **Reliable live selection reading** preserving highlighted text across toolbar clicks and reading line-by-line

### Docs & Transparency
- Updated `README.md`, `README.fa.md`, and `docs/PRIVACY.md` for `1.3.0`, Firefox support, and transparent TTS/Summary server usage

## 1.2.1 — Accessible Chrome — 2026-09-19

### UI chrome (light / dark)
- Popup, floating toolbar, onboarding tour, and full options page share the same mockup-aligned chrome
- Panel light/dark toggle (`uiChrome`) with large, elderly-friendly controls
- Toolbar chip + expanded panel polish; scroll fits viewport; themed scrollbar
- Options page redesigned to match popup atmosphere

### Product UX
- Page type visible in toolbar
- Default language selector in Look & profile (popup + options)
- Instant settings apply more reliably to the open tab
- Toolbar brand label follows FA/EN locale

### Firefox (parallel pack)
- `npm run build:firefox` / `pack:firefox` produce an AMO zip alongside the Chrome CWS zip
- See `docs/FIREFOX_RELEASE.md`

## 1.2.0 — Understand — 2026-09-17

### Understand layer
- Semantic Page Analyzer (`PageStructure`, landmarks, heading tree, articles, links, buttons)
- Deterministic page-type detection (ARTICLE / NEWS / FORM / …) with confidence + signals
- Form Analyzer (label association, ARIA, required, validation attrs) — describe only, no autofill
- Events: `page:analyzed`, `page:type-detected`, `form:analyzed`, `reader:structure-ready`, `profile:changed`

### Smart Reader 2.0
- TOC from headings, previous/next section, reading progress bar
- Combines Readability with semantic heading tree; FA/EN UI labels

### Accessibility profiles & site prefs
- Presets: Normal, Low vision, Elderly, Reading, High contrast, Custom
- `sitePreferences` overrides (theme/zoom/reader/focus) + `normalizeSiteKey`
- Settings schema v2 migration (preserves 1.1.x user config; keeps `disabledSites`)

### Architecture prep
- `AIProvider` interface stub only — core stays non-AI / local-first

## 1.1.1 — 2026-09-16

### Themes
- Google search pill and SERP chrome contrast fixes (incomplete inner bar, Show more fade, tab underlines)
- Safer theme scrub (no full-page style scan that crashed Search)

## 0.1.0 — MVP (2026-07-21)

### Product
- Offline Chrome MV3 accessibility layer (toolbar, themes, smart zoom, reader mode, TTS, reading focus)
- Opt-in activation — pages stay at browser defaults until the user enables Dastresa
- Safe Look defaults (`normal` theme; no forced large controls)
- Per-site disable from the popup
- Persian / English UI with RTL support

### Trust & brand
- Privacy policy draft for store hosting (`docs/PRIVACY.md`)
- Brand foundation and store listing copy (`docs/BRAND.md`, `docs/STORE_LISTING.md`)
- Extension icons refreshed to Dastresa navy/cyan mark

### Quality
- Settings hydrate before theme/zoom apply (no refresh flash of wrong defaults)
- Focus cursor elevates above modal dialogs (top layer / popover)
- Accessibility polish: RTL switch, larger touch targets, reduced-motion, higher contrast chrome
