# Dastresa

**[English](README.md)** · **[فارسی](README.fa.md)**

<p align="center">
  <img src="docs/brand/store-icon-128.png" alt="Dastresa logo" width="96" height="96" />
  &nbsp;&nbsp;&nbsp;
  <img src="docs/brand/najino-logo.svg" alt="Najino Group — Digital Agency" height="96" />
</p>

<p align="center">
  <strong>Dastresa</strong> by <a href="https://najino.com/">Najino Group</a>
</p>

**Make every website easier to read and use.**

Dastresa is an **offline-first** browser extension (Manifest V3) for **Chrome and Firefox** that adds a calm accessibility layer to any website. It helps older adults, low-vision users, and people with low digital literacy browse more independently.

This is **not** a screen reader. Visual reading tools (themes, zoom, reader, focus, toolbar) and browser voices run **locally** — no tracking, no analytics, and no browsing history collection.

**Network features (strictly functional, no tracking):**
- **Persian Neural TTS:** Sends only the text chunks being read (or pre-buffered for smooth playback) to the configured TTS server to synthesize and download audio, then caches the audio locally in IndexedDB (SHA-256 key, no raw text stored). You can switch to **Browser voices** in Settings anytime for 100% offline speech.
- **Page Summary (opt-in):** Calls the Dastresa Summary API (or your own Luma/Gemini key) **only when you tap Summary**.

> Brand, store copy, and privacy: [`docs/BRAND.md`](docs/BRAND.md) · [`docs/STORE_LISTING.md`](docs/STORE_LISTING.md) · [`docs/PRIVACY.md`](docs/PRIVACY.md)  
> Release steps: [`docs/RELEASE_CHECKLIST.md`](docs/RELEASE_CHECKLIST.md) · Firefox/AMO: [`docs/FIREFOX_RELEASE.md`](docs/FIREFOX_RELEASE.md)

**Latest GitHub release:** [v1.3.1 for Chrome and Firefox](https://github.com/Dastresa/Dastresa/releases/tag/v1.3.1). Download the browser-specific ZIP under **Assets**. These packages are separate from Chrome Web Store and Mozilla Add-ons; this release does not update either listing.

### Security in v1.3.1

- The optional private Persian speech service requires HTTPS. The extension refuses HTTP and redirects for this service, and does not bundle service credentials. Browser voices remain available without sending text to that service.
- On Firefox, online features require optional data permissions that can be managed in Settings. Offline reading tools do not require those permissions.
- If you previously used real private speech-service credentials over HTTP or included them in a distributed build, rotate or revoke them. This is a precaution, not a claim of unauthorized access.

## Features

| Module | What it does |
|--------|----------------|
| Accessibility Toolbar | Floating, draggable, large touch targets, page-type indicator |
| Smart Zoom | Text size and reading spacing |
| Themes | Opt-in dark / light / high-contrast looks |
| Reader Mode | Cleaner article view (Readability) with heading TOC |
| Text To Speech | Persian neural voice (lookahead pipeline, mixed-language English switching, silence trimming, IndexedDB cache) or offline browser voices, with line/selection highlight |
| Reading Focus | Dim distractions, reading ruler, high-visibility cursor |
| Page Summary | One-tap page summary (free daily quota or optional Luma / Gemini key) |
| Settings & Profiles | Persian / English · accessibility profiles · per-site disable · on-device storage |
| Onboarding | Short welcome tour after install |

**Safe defaults:** off until you Enable · Normal (browser) look · does not rewrite pages on install.

### Persian Neural TTS (transparency & privacy)

- **What is sent:** Only the text excerpt being read (plus upcoming lines buffered ahead or prewarmed when you open the toolbar / enable auto-read) is sent to the configured TTS endpoint solely to synthesize and download audio.
- **Local cache:** Synthesized audio is cached locally in the extension's **IndexedDB** using a one-way **SHA-256** hash of `(text + TTS parameters)` (max 500 entries / 50 MB / 30-day TTL). Raw page text is **not** stored in the cache.
- **Offline option:** Switch **Speech engine → Browser voices** in Settings at any time to keep 100% of speech synthesis on-device.

### Page Summary (opt-in)

| Mode | Behavior |
|------|----------|
| **Free (default)** | Uses the Dastresa Summary API (~**5 summaries / IP / day**) |
| **Own Luma / Gemini key** | Choose Luma or Gemini in Settings → your key + model (bypasses free limit) |

- Page text is sent **only** when you use Summary.
- Free API key stays on the **standalone** Summary API project (not inside the extension package).
- Details: [`src/features/page-summary/README.md`](src/features/page-summary/README.md) · sibling repo [`../Dastresa-Summary-API`](../Dastresa-Summary-API)

## Quick start

```bash
npm install
npm run build
```

Then in Chrome:

1. Open `chrome://extensions`
2. Enable **Developer mode**
3. **Load unpacked** → select the `dist/` folder
4. Open the popup → **Enable Dastresa**
5. Use the on-page toolbar

Firefox (temporary load):

```bash
npm run build:firefox
```

1. Open `about:debugging#/runtime/this-firefox`
2. **Load Temporary Add-on** → `dist-firefox/manifest.json`
3. Enable from the toolbar button

Store zips:

```bash
npm run pack:mvp        # Chrome Web Store → release/dastresa-mvp-<version>.zip
npm run pack:firefox    # AMO → release/dastresa-firefox-<version>.zip
```

### Local Persian TTS configuration (optional)

For v1.3.1, configure an HTTPS speech endpoint and any required service credentials at runtime in the extension’s local configuration. Do not put credentials in build variables or distributed ZIPs. If no valid endpoint is configured, use browser voices. For a source build that includes these safeguards, use the [v1.3.1 tag](https://github.com/Dastresa/Dastresa/tree/v1.3.1), not an older checkout.

```bash
npm run dev
```

### Local free Summary backend (separate project)

```bash
cd ../Dastresa-Summary-API
npm install
cp .dev.vars.example .dev.vars
# put LUMA_API_KEY in .dev.vars
npm run dev
```

Default URL: `http://127.0.0.1:8787` → set `SUMMARY_API.BASE_URL` in `src/core/constants/index.ts`.

After deploy, point that constant at your Worker URL.

## Scripts

| Command | Purpose |
|---------|---------|
| `npm run dev` | Vite + CRX watch build |
| `npm run build` | Typecheck + production build |
| `npm run pack:mvp` | Zip `dist/` into `release/` for store upload |
| `npm run typecheck` | TypeScript only |
| `npm run lint` | ESLint |
| `npm test` | Vitest unit / component / integration |
| `npm run test:e2e` | Playwright fixture smoke |
| `npm run test:a11y` | Accessibility invariant tests |

## Privacy

- No analytics, ad trackers, or browsing-history logging
- Settings, profiles, and optional API keys stay on device (`chrome.storage.local`)
- Visual reading tools and browser voices run 100% locally without network calls
- **Persian Neural TTS:** sends only the text chunks being read (or pre-buffered for smooth playback) to the configured TTS endpoint to synthesize audio, and caches audio locally in **IndexedDB** via a one-way `SHA-256` hash (no raw text stored in cache)
- **Page Summary (opt-in):** only when you tap Summary, page text goes to the free Dastresa Summary API **or** (if configured) Luma/Gemini with your key

Full policy: [`docs/PRIVACY.md`](docs/PRIVACY.md)

## Architecture notes

- Feature-plugin layout under `src/features/` with ports/adapters (see [`docs/adr/001-feature-plugin-ports.md`](docs/adr/001-feature-plugin-ports.md))
- Settings schema: `src/core/settings/`
- Summary API: sibling project [`../Dastresa-Summary-API`](../Dastresa-Summary-API) (HTTP only)

## Docs

| Doc | Topic |
|-----|--------|
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | How the extension is structured |
| [`docs/SETUP.md`](docs/SETUP.md) | Environment setup |
| [`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md) | Dev workflow |
| [`docs/BRAND.md`](docs/BRAND.md) | Brand foundation |
| [`docs/PRIVACY.md`](docs/PRIVACY.md) | Privacy policy |
| [`docs/STORE_LISTING.md`](docs/STORE_LISTING.md) | Chrome Web Store copy |
| [`docs/RELEASE_CHECKLIST.md`](docs/RELEASE_CHECKLIST.md) | Ship checklist |
| [`../Dastresa-Summary-API/README.md`](../Dastresa-Summary-API/README.md) | Summary API (standalone) |
| [`src/features/page-summary/README.md`](src/features/page-summary/README.md) | Page Summary feature |

## Website & Publisher

- Website: **[dastresa.ir](https://dastresa.ir/)**
- Made by **[Najino Group](https://najino.com/)** — Digital Agency · [najino.com](https://najino.com/)

## License

[MIT](LICENSE) — Copyright (c) 2026 Najino Team
