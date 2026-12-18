/**
 * ElevenLabs Text-to-Speech client (BYOK — Bring Your Own Key).
 * Network calls must run only from the extension background service worker
 * so the user's API key is never exposed to page scripts or content scripts.
 */

import { encodeBytesToDataUrl, type PersianTtsTimings } from '@/core/api/persian-tts';

export const ELEVENLABS_API = {
  BASE_URL: 'https://api.elevenlabs.io/v1',
  DEFAULT_MODEL: 'eleven_multilingual_v2',
  DEFAULT_VOICE_ID: 'EXAVITQu4vr4xnSDxMaL', // Sarah (premade multilingual voice)
  MODELS: ['eleven_multilingual_v2', 'eleven_flash_v2_5', 'eleven_turbo_v2_5'] as const,
  VOICES: [
    { id: 'EXAVITQu4vr4xnSDxMaL', name: 'Sarah' },
    { id: '21m00Tcm4TlvDq8ikWAM', name: 'Rachel' },
    { id: 'pNInz6obpgDQGcFmaJgB', name: 'Adam' },
    { id: 'TxGEqnHWrfWFTfGW9XjX', name: 'Josh' },
  ] as const,
} as const;

export type ElevenLabsTtsOptions = {
  apiKey: string;
  modelId?: string;
  voiceId?: string;
};

export type ElevenLabsTtsResult = {
  dataUrl: string;
  timings: PersianTtsTimings;
};

const REQUEST_TIMEOUT_MS = 25_000;

export function isElevenLabsErrorCode(code: string): boolean {
  return code.startsWith('elevenlabs_');
}

export async function synthesizeElevenLabsSpeech(
  text: string,
  options: ElevenLabsTtsOptions,
): Promise<ElevenLabsTtsResult> {
  const apiKey = options.apiKey.trim();
  if (!apiKey) {
    throw new Error('elevenlabs_missing_key');
  }

  const trimmedText = text.trim();
  if (!trimmedText) {
    throw new Error('elevenlabs_empty_text');
  }

  const voiceId = (options.voiceId?.trim() || ELEVENLABS_API.DEFAULT_VOICE_ID).replace(
    /[^a-zA-Z0-9_-]/g,
    '',
  );
  const modelId = options.modelId?.trim() || ELEVENLABS_API.DEFAULT_MODEL;
  const url = `${ELEVENLABS_API.BASE_URL}/text-to-speech/${voiceId}`;

  const t0 = performance.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: {
        'xi-api-key': apiKey,
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg',
      },
      body: JSON.stringify({
        text: trimmedText,
        model_id: modelId,
      }),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }

  const callMs = Math.round(performance.now() - t0);

  if (!res.ok) {
    if (res.status === 401) throw new Error('elevenlabs_unauthorized');
    if (res.status === 402) throw new Error('elevenlabs_quota_exceeded');
    if (res.status === 429) throw new Error('elevenlabs_rate_limited');
    throw new Error(`elevenlabs_error_${res.status}`);
  }

  const tDownload = performance.now();
  const buf = await res.arrayBuffer();
  const downloadMs = Math.round(performance.now() - tDownload);

  const tEncode = performance.now();
  const bytes = new Uint8Array(buf);
  const mime = res.headers.get('content-type') || 'audio/mpeg';
  const dataUrl = encodeBytesToDataUrl(bytes, mime);
  const encodeMs = Math.round(performance.now() - tEncode);

  return {
    dataUrl,
    timings: {
      loginMs: 0,
      callMs,
      pollMs: 0,
      downloadMs,
      encodeMs,
      totalMs: Math.round(performance.now() - t0),
    },
  };
}
