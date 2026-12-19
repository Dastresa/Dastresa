# Privacy Policy — Dastresa

**Effective date:** 2026-12-12  
**Product:** Dastresa browser extension (Chrome & Firefox, Manifest V3)  
**Publisher:** Najino Agency ([dastresa.ir](https://dastresa.ir/))  

This policy describes how Dastresa handles information. It is written for Chrome Web Store compliance and for users who need plain language.

## Summary

Dastresa is an **offline-first accessibility tool**. It does **not** collect personal browsing data, does **not** track or log the websites you visit, and does **not** sell data. Visual reading tools and browser speech run entirely on your device; when you use **Persian Neural TTS** or **Page Summary**, only the specific text excerpt you choose to read or summarize is sent to generate the audio or summary.

## Security and data permissions in the GitHub v1.3.1 packages

The optional private Persian speech client accepts only HTTPS endpoints and refuses redirects. The distributed extension does not include private speech-service credentials. If the configured service requires authentication, the extension sends the locally configured login details only to that service over HTTPS. Online speech and summaries can involve sending selected page text, as described below. Browser voices do not send text to the private service.

In Firefox, website content and authentication data are optional permissions, requested only for features that need them. You can manage those permissions in extension Settings. Offline reading tools do not require either permission.

These changes apply to the [GitHub v1.3.1 packages](https://github.com/Dastresa/Dastresa/releases/tag/v1.3.1). They do not describe an update to either browser store.

## What Dastresa does

On websites you visit (after you enable it), Dastresa can:

- Change how text looks (size, theme, focus aids)
- Read text aloud using your browser’s built-in speech voices
- Show a floating accessibility toolbar

These features run **inside your browser** on your device.

## Data stored on your device

Settings are saved with Chrome’s `chrome.storage.local`, for example:

- Whether the extension is enabled
- Theme, zoom, speech preferences
- Reading focus options
- Toolbar position
- Sites you chose to disable
- Language (Persian / English)

This data stays on your device unless you sync browser settings through your own browser account (controlled by your browser vendor, not by Dastresa).

## Persian Neural Speech (TTS) & Local Audio Cache

When **Speech engine** is set to the Persian neural voice (default when configured), short excerpts of page text you choose to hear (along with upcoming lines pre-buffered for gapless playback when reading or opening the toolbar / enabling auto-read) are sent to the configured TTS server strictly to synthesize and download audio, then played locally.

- **Local audio cache:** Synthesized audio bytes are cached locally in the extension's background **IndexedDB** using a one-way **SHA-256** hash of `(text + TTS parameters)` (up to 500 entries / 50 MB / 30-day TTL). **Raw page text is not stored in this cache.**
- **No profiling or tracking:** Requests are used solely to return synthesized audio and are not tied to user accounts or browsing history.
- **Offline mode:** You can switch **Speech engine** to **Browser voices** anytime (100% on-device, zero network requests).

## What we do not collect

Dastresa’s extension code does **not**:

- Run analytics or advertising trackers
- Record the websites you visit to a Dastresa backend
- Upload passwords or form data
- Require an account
- Use remote AI for summarization unless you opt into Summary features

## Permissions (why they exist)

| Permission | Reason |
|------------|--------|
| `storage` | Save your accessibility preferences on the device |
| Access to websites (`http`/`https`) | Apply the reading tools on pages you open |
| `activeTab` | Talk to the current tab when you use the popup |

## Third parties

Dastresa does not embed third-party analytics or advertising SDKs. Browser speech uses voices installed in your OS/browser; if you configure your own Luma or Gemini API key for Page Summary, summary requests go directly to that provider using your key.

## Children’s privacy

Dastresa is a general accessibility tool and does not knowingly collect children’s personal information.

## Changes

If this policy changes, we will update the effective date on this page. Material changes will be reflected in the Chrome Web Store listing when required.

## Contact

For privacy questions about Dastresa, contact **Najino Agency** through the support channel listed on the Chrome Web Store listing (or the project repository maintainers).

---

**Hosting note for release:** Publish this document at a stable HTTPS URL (GitHub Pages, project site, or docs host) and paste that URL into the Chrome Web Store “Privacy policy” field before submitting.
