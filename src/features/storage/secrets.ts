import { STORAGE_KEYS } from '@/core/constants';

export type DastresaSecrets = {
  /** User Luma API key */
  lumaApiKey?: string;
  /** User Google Gemini API key */
  geminiApiKey?: string;
  /** User ElevenLabs API key (BYOK for TTS) */
  elevenLabsApiKey?: string;
  /** @deprecated migrated to lumaApiKey */
  summaryApiKey?: string;
  /** Optional override for private Persian TTS Gradio auth & URL */
  persianTtsUrl?: string;
  persianTtsUsername?: string;
  persianTtsPassword?: string;
};

export async function readSecrets(): Promise<DastresaSecrets> {
  try {
    const result = await chrome.storage.local.get(STORAGE_KEYS.SECRETS);
    const raw = result[STORAGE_KEYS.SECRETS];
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    const data = raw as DastresaSecrets;
    const luma =
      (typeof data.lumaApiKey === 'string' && data.lumaApiKey.trim()) ||
      (typeof data.summaryApiKey === 'string' && data.summaryApiKey.trim()) ||
      undefined;
    const gemini = (typeof data.geminiApiKey === 'string' && data.geminiApiKey.trim()) || undefined;
    const elevenLabs =
      (typeof data.elevenLabsApiKey === 'string' && data.elevenLabsApiKey.trim()) || undefined;
    const persianTtsUrl =
      typeof data.persianTtsUrl === 'string' && data.persianTtsUrl.trim()
        ? data.persianTtsUrl.trim()
        : undefined;
    const persianTtsUsername =
      typeof data.persianTtsUsername === 'string' && data.persianTtsUsername.trim()
        ? data.persianTtsUsername.trim()
        : undefined;
    const persianTtsPassword =
      typeof data.persianTtsPassword === 'string' && data.persianTtsPassword.trim()
        ? data.persianTtsPassword.trim()
        : undefined;
    return {
      lumaApiKey: luma,
      geminiApiKey: gemini,
      elevenLabsApiKey: elevenLabs,
      persianTtsUrl,
      persianTtsUsername,
      persianTtsPassword,
    };
  } catch {
    return {};
  }
}

export async function writeSecrets(partial: DastresaSecrets): Promise<DastresaSecrets> {
  const current = await readSecrets();
  const next: DastresaSecrets = { ...current };

  if (partial.lumaApiKey !== undefined) {
    next.lumaApiKey = partial.lumaApiKey.trim() || undefined;
  } else if (partial.summaryApiKey !== undefined) {
    next.lumaApiKey = partial.summaryApiKey.trim() || undefined;
  }

  if (partial.geminiApiKey !== undefined) {
    next.geminiApiKey = partial.geminiApiKey.trim() || undefined;
  }

  if (partial.elevenLabsApiKey !== undefined) {
    next.elevenLabsApiKey = partial.elevenLabsApiKey.trim() || undefined;
  }

  if (partial.persianTtsUrl !== undefined) {
    next.persianTtsUrl = partial.persianTtsUrl.trim() || undefined;
  }
  if (partial.persianTtsUsername !== undefined) {
    next.persianTtsUsername = partial.persianTtsUsername.trim() || undefined;
  }
  if (partial.persianTtsPassword !== undefined) {
    next.persianTtsPassword = partial.persianTtsPassword.trim() || undefined;
  }

  delete next.summaryApiKey;
  await chrome.storage.local.set({ [STORAGE_KEYS.SECRETS]: next });
  return next;
}
