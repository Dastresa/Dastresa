import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const origin = 'https://voice.example.test';
const auth = { baseUrl: origin, username: 'test-user', password: 'test-password' };
const fetchMock = vi.fn<typeof fetch>();
const loadClient = () => import('@/core/api/persian-tts');

beforeEach(() => {
  vi.resetModules();
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

function mockUntilAudio(url: string) {
  fetchMock
    .mockResolvedValueOnce(new Response('', { status: 200 }))
    .mockResolvedValueOnce(Response.json({ event_id: 'test-event' }))
    .mockResolvedValueOnce(
      new Response('event: complete\ndata: ' + JSON.stringify([{ url }]) + '\n\n'),
    );
}

describe('Persian TTS secure transport', () => {
  it.each([
    'http://voice.example.test',
    'http://localhost:7860',
    'https://name:secret@voice.example.test',
    '//voice.example.test',
  ])('does not send credentials or text to an invalid endpoint (%s)', async (baseUrl) => {
    const { synthesizePersianSpeech } = await loadClient();
    await expect(synthesizePersianSpeech('test', { ...auth, baseUrl })).rejects.toThrow(
      /persian_tts_(insecure|invalid)_url/,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('does not fall back to build-time credentials or endpoint', async () => {
    const { synthesizePersianSpeech } = await loadClient();
    await expect(synthesizePersianSpeech('test', { ...auth, baseUrl: undefined })).rejects.toThrow(
      'persian_tts_not_configured',
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('uses HTTPS without redirects for login, synthesis, polling, and audio', async () => {
    mockUntilAudio('/audio.wav');
    fetchMock.mockResolvedValueOnce(
      new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'audio/wav' } }),
    );
    const { synthesizePersianSpeech } = await loadClient();
    await expect(synthesizePersianSpeech('test', auth)).resolves.toMatchObject({
      dataUrl: 'data:audio/wav;base64,AQID',
    });
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      origin + '/login',
      origin + '/gradio_api/call/synthesize',
      origin + '/gradio_api/call/synthesize/test-event',
      origin + '/audio.wav',
    ]);
    expect(fetchMock.mock.calls.every(([, init]) => init?.redirect === 'error')).toBe(true);
  });

  it.each(['http://voice.example.test/audio.wav', 'https://other.example.test/audio.wav'])(
    'does not fetch an insecure or cross-origin audio result (%s)',
    async (url) => {
      mockUntilAudio(url);
      const { synthesizePersianSpeech } = await loadClient();
      await expect(synthesizePersianSpeech('test', auth)).rejects.toThrow(
        /persian_tts_(insecure_url|untrusted_audio_origin)/,
      );
      expect(fetchMock).toHaveBeenCalledTimes(3);
    },
  );

  it('does not retry or synthesize after a refused login redirect', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Redirect not allowed'));
    const { synthesizePersianSpeech } = await loadClient();
    await expect(synthesizePersianSpeech('test', auth)).rejects.toThrow('Redirect not allowed');
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      origin + '/login',
      expect.objectContaining({ redirect: 'error' }),
    );
  });
});
