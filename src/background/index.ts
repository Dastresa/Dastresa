/**
 * Dastresa MV3 service worker — lean coordinator only.
 */

import {
  decodeDataUrlToBytes,
  encodeBytesToDataUrl,
  PERSIAN_TTS,
  synthesizePersianSpeech,
} from '@/core/api/persian-tts';
import { ELEVENLABS_API, synthesizeElevenLabsSpeech } from '@/core/api/elevenlabs-tts';
import { computeTtsCacheKey, TtsAudioCache } from '@/background/tts-cache';
import { GEMINI_API, LUMA_API, ONBOARDING_VERSION, STORAGE_KEYS } from '@/core/constants';
import { parseSettings } from '@/core/settings';
import type { OnboardingState } from '@/features/onboarding/onboarding-storage';
import {
  summarizeViaBackend,
  summarizeWithGemini,
  summarizeWithLuma,
} from '@/features/page-summary/luma-client';
import { readSecrets } from '@/features/storage/secrets';
import { maySendFirefoxData } from '@/core/api/firefox-data-consent';

const ttsCache = new TtsAudioCache();

async function seedOnboardingOnInstall(): Promise<void> {
  const initial: OnboardingState = {
    completed: false,
    version: ONBOARDING_VERSION,
  };
  await chrome.storage.local.set({ [STORAGE_KEYS.ONBOARDING]: initial });
  await chrome.tabs.create({
    url: chrome.runtime.getURL('src/onboarding/index.html'),
  });
}

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    void seedOnboardingOnInstall();
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'open-options') {
    void chrome.runtime.openOptionsPage();
    sendResponse({ ok: true });
    return true;
  }
  if (message?.type === 'open-onboarding') {
    void chrome.tabs.create({
      url: chrome.runtime.getURL('src/onboarding/index.html'),
    });
    sendResponse({ ok: true });
    return true;
  }
  if (message?.type === 'ping') {
    sendResponse({ ok: true, version: '1.1.1' });
    return true;
  }
  if (message?.type === 'dastresa-tts-clear-cache') {
    void (async () => {
      await ttsCache.clear();
      sendResponse({ ok: true });
    })();
    return true;
  }
  if (message?.type === 'dastresa-persian-tts') {
    void (async () => {
      try {
        const text = String(message.text ?? '').trim();
        if (!text) {
          sendResponse({ ok: false, error: 'persian_tts_empty' });
          return;
        }
        const stored = await chrome.storage.local.get(STORAGE_KEYS.SETTINGS);
        const settings = parseSettings(stored[STORAGE_KEYS.SETTINGS]);
        const requestedProvider =
          message.provider === 'elevenlabs' || message.provider === 'persian-server'
            ? message.provider
            : settings.speech.provider;

        if (!(await maySendFirefoxData(true))) {
          sendResponse({ ok: false, error: 'firefox_data_consent_required' });
          return;
        }

        if (requestedProvider === 'elevenlabs') {
          const modelId = settings.speech.elevenLabsModel || ELEVENLABS_API.DEFAULT_MODEL;
          const voiceId = settings.speech.elevenLabsVoiceId || ELEVENLABS_API.DEFAULT_VOICE_ID;
          const cacheKey = await computeTtsCacheKey(text, {
            provider: 'elevenlabs',
            modelId,
            voiceId,
          }).catch(() => '');
          if (cacheKey) {
            const hit = await ttsCache.get(cacheKey);
            if (hit) {
              const tEncode = performance.now();
              const dataUrl = encodeBytesToDataUrl(new Uint8Array(hit.bytes), hit.mime);
              const encodeMs = Math.round(performance.now() - tEncode);
              sendResponse({
                ok: true,
                dataUrl,
                timings: {
                  loginMs: 0,
                  callMs: 0,
                  pollMs: 0,
                  downloadMs: 0,
                  encodeMs,
                  totalMs: encodeMs,
                  cacheHit: true,
                },
              });
              return;
            }
          }
          const secrets = await readSecrets();
          const result = await synthesizeElevenLabsSpeech(text, {
            apiKey: secrets.elevenLabsApiKey ?? '',
            modelId,
            voiceId,
          });
          if (cacheKey) {
            const decoded = decodeDataUrlToBytes(result.dataUrl);
            if (decoded) {
              void ttsCache.put(cacheKey, decoded.bytes.slice().buffer, decoded.mime);
            }
          }
          sendResponse({
            ok: true,
            dataUrl: result.dataUrl,
            timings: result.timings,
          });
          return;
        }

        const cacheKey = await computeTtsCacheKey(text, PERSIAN_TTS.DEFAULTS).catch(() => '');
        if (cacheKey) {
          const hit = await ttsCache.get(cacheKey);
          if (hit) {
            const tEncode = performance.now();
            const dataUrl = encodeBytesToDataUrl(new Uint8Array(hit.bytes), hit.mime);
            const encodeMs = Math.round(performance.now() - tEncode);
            sendResponse({
              ok: true,
              dataUrl,
              timings: {
                loginMs: 0,
                callMs: 0,
                pollMs: 0,
                downloadMs: 0,
                encodeMs,
                totalMs: encodeMs,
                cacheHit: true,
              },
            });
            return;
          }
        }
        const secrets = await readSecrets();
        const result = await synthesizePersianSpeech(text, {
          baseUrl: secrets.persianTtsUrl?.trim(),
          username: secrets.persianTtsUsername?.trim() ?? '',
          password: secrets.persianTtsPassword?.trim() ?? '',
        });
        if (cacheKey) {
          const decoded = decodeDataUrlToBytes(result.dataUrl);
          if (decoded) {
            void ttsCache.put(cacheKey, decoded.bytes.slice().buffer, decoded.mime);
          }
        }
        sendResponse({
          ok: true,
          dataUrl: result.dataUrl,
          meta: result.meta,
          timings: result.timings,
        });
      } catch (error) {
        sendResponse({
          ok: false,
          error: error instanceof Error ? error.message : 'persian_tts_failed',
        });
      }
    })();
    return true;
  }
  if (message?.type === 'dastresa-summarize') {
    void (async () => {
      try {
        const secrets = await readSecrets();
        const stored = await chrome.storage.local.get(STORAGE_KEYS.SETTINGS);
        const settings = parseSettings(stored[STORAGE_KEYS.SETTINGS]);
        const title = String(message.title ?? '');
        const text = String(message.text ?? '');
        const locale = message.locale === 'en' ? 'en' : 'fa';
        const provider = settings.summaryProvider;
        if (!(await maySendFirefoxData(provider === 'luma' || provider === 'gemini'))) {
          sendResponse({
            ok: false,
            code: 'firefox_data_consent_required',
            error: 'firefox_data_consent_required',
          });
          return;
        }

        let summary: string;
        if (provider === 'luma') {
          const lumaKey = secrets.lumaApiKey?.trim();
          if (!lumaKey) {
            sendResponse({ ok: false, code: 'missing_api_key', error: 'missing_api_key' });
            return;
          }
          summary = await summarizeWithLuma({
            apiKey: lumaKey,
            model: settings.summaryModel || LUMA_API.DEFAULT_MODEL,
            title,
            text,
            locale,
          });
        } else if (provider === 'gemini') {
          const geminiKey = secrets.geminiApiKey?.trim();
          if (!geminiKey) {
            sendResponse({ ok: false, code: 'missing_api_key', error: 'missing_api_key' });
            return;
          }
          summary = await summarizeWithGemini({
            apiKey: geminiKey,
            model: settings.summaryModel || GEMINI_API.DEFAULT_MODEL,
            title,
            text,
            locale,
          });
        } else {
          // Free tier → Dastresa-API-Core per docs.json
          summary = await summarizeViaBackend({
            title,
            text,
            locale,
          });
        }

        sendResponse({ ok: true, summary });
      } catch (error) {
        const errMessage = error instanceof Error ? error.message : 'summary_failed';
        const isOffline = /failed to fetch|networkerror|load failed|could not connect/i.test(
          errMessage,
        );
        const known = [
          'missing_api_key',
          'rate_limited',
          'text_too_short',
          'server_misconfigured',
          'invalid_json',
          'summary_failed',
        ] as const;
        const code = isOffline ? 'offline' : (known.find((k) => k === errMessage) ?? 'api_error');
        sendResponse({
          ok: false,
          code,
          error: errMessage,
        });
      }
    })();
    return true;
  }
  return false;
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (changes['Dastresa.settings']) {
    // no-op: local watchers hydrate features
  }
});
