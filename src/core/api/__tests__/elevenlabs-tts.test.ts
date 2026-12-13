import { afterEach, describe, expect, it, vi } from 'vitest';
import { ELEVENLABS_API, synthesizeElevenLabsSpeech } from '@/core/api/elevenlabs-tts';

describe('synthesizeElevenLabsSpeech', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('rejects empty API key without making network requests', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    await expect(synthesizeElevenLabsSpeech('سلام', { apiKey: '   ' })).rejects.toThrow(
      'elevenlabs_missing_key',
    );
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('maps 401, 402, and 429 responses to structured error codes without leaking the key', async () => {
    const secretKey = 'sk_test_super_secret_123';
    for (const [status, expectedCode] of [
      [401, 'elevenlabs_unauthorized'],
      [402, 'elevenlabs_quota_exceeded'],
      [429, 'elevenlabs_rate_limited'],
    ] as const) {
      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response('error', { status }));
      let caught: Error | undefined;
      try {
        await synthesizeElevenLabsSpeech('سلام دنیا', { apiKey: secretKey });
      } catch (err) {
        caught = err as Error;
      }
      expect(caught?.message).toBe(expectedCode);
      expect(caught?.message).not.toContain(secretKey);
    }
  });

  it('calls ElevenLabs TTS endpoint with xi-api-key and returns audio data URL', async () => {
    const audioBytes = new Uint8Array([0x49, 0x44, 0x33, 0x03]);
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(audioBytes, {
        status: 200,
        headers: { 'content-type': 'audio/mpeg' },
      }),
    );

    const result = await synthesizeElevenLabsSpeech('سلام', {
      apiKey: 'sk_test_key',
      modelId: 'eleven_flash_v2_5',
      voiceId: 'EXAVITQu4vr4xnSDxMaL',
    });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0]!;
    expect(url).toBe(`${ELEVENLABS_API.BASE_URL}/text-to-speech/EXAVITQu4vr4xnSDxMaL`);
    expect((init?.headers as Record<string, string>)['xi-api-key']).toBe('sk_test_key');
    expect(result.dataUrl).toMatch(/^data:audio\/mpeg;base64,/);
  });
});
