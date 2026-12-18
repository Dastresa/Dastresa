# Privacy Policy — Dastresa

**Effective date:** 2026-12-12  
**Product:** Dastresa browser extension (Chrome & Firefox, Manifest V3)  
**Publisher:** Najino Agency ([dastresa.ir](https://dastresa.ir/))  

This policy describes how Dastresa handles information. It is written for Chrome Web Store compliance and for users who need plain language.

## Summary

Dastresa is an **offline-first accessibility tool**. It does **not** collect personal browsing data, does **not** track or log the websites you visit, and does **not** sell data. Visual reading tools and browser speech run entirely on your device; when you use **Persian Neural TTS** or **Page Summary**, only the specific text excerpt you choose to read or summarize is sent to generate the audio or summary.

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
- **Service authentication:** If a private Persian TTS service is configured, the extension uses the locally configured service username and password to sign in to that service over HTTPS. The extension rejects redirects and does not put credentials in the extension package. This is not a Dastresa user account.
- **No profiling or tracking by Dastresa:** The extension does not maintain a history of the pages you visit.
- **Offline mode:** You can switch **Speech engine** to **Browser voices** anytime (100% on-device, zero network requests).

### Firefox consent

Offline reading and browser voices require no data transmission permission. Firefox users can grant or revoke optional permissions in Dastresa Settings or the browser’s add-ons manager. Online summary and speech require permission for website content; authenticated providers additionally require permission for authentication information. Without the necessary permission, the extension does not send the request. Online speech falls back to browser voices.

## What we do not collect

Dastresa’s extension code does **not**:

- Run analytics or advertising trackers
- Record the websites you visit to a Dastresa backend
- Read or upload passwords or form data from the websites you visit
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
