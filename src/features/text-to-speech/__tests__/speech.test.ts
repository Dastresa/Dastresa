import { describe, expect, it, vi } from 'vitest';
import {
  chunkTextForTts,
  computeRtf,
  splitFastFirstChunk,
  splitMixedLanguageSegments,
} from '@/core/api/persian-tts';
import { SpeechEngine } from '@/features/text-to-speech';

describe('SpeechEngine', () => {
  it('transitions to playing on play', async () => {
    const states: string[] = [];
    const synth = window.speechSynthesis;
    const speakSpy = vi.spyOn(synth, 'speak').mockImplementation((utterance) => {
      const handler = utterance.onstart as ((ev: Event) => void) | null;
      handler?.(new Event('start'));
    });

    const engine = new SpeechEngine(
      synth,
      (state) => states.push(state),
      () => undefined,
    );
    engine.configure({
      rate: 1,
      pitch: 1,
      volume: 1,
      voiceURI: '',
      preferPersian: true,
      provider: 'browser',
      autoReadOnEnable: false,
    });

    await engine.play(['First paragraph']);
    expect(speakSpy).toHaveBeenCalled();
    expect(states).toContain('playing');
  });

  it('stops speech', async () => {
    const engine = new SpeechEngine(
      window.speechSynthesis,
      () => undefined,
      () => undefined,
    );
    engine.configure({
      rate: 1,
      pitch: 1,
      volume: 1,
      voiceURI: '',
      preferPersian: true,
      provider: 'browser',
      autoReadOnEnable: false,
    });
    await engine.play(['Hello']);
    engine.stop();
    expect(engine.getState()).toBe('stopped');
  });

  it('keeps short paragraphs whole and splits long ones at sentence boundaries', () => {
    expect(chunkTextForTts('جمله اول. جمله دوم؟ ادامه متن.')).toEqual([
      'جمله اول. جمله دوم؟ ادامه متن.',
    ]);
    const long =
      'این جمله اول است و به اندازه کافی طولانی است تا تست شود. این جمله دوم است که باید در بخش بعدی خوانده شود.';
    expect(chunkTextForTts(long, 65)).toEqual([
      'این جمله اول است و به اندازه کافی طولانی است تا تست شود.',
      'این جمله دوم است که باید در بخش بعدی خوانده شود.',
    ]);
  });

  it('ignores stale utterances from a superseded play call', async () => {
    const spoken: string[] = [];
    const utterances: SpeechSynthesisUtterance[] = [];
    const synth = window.speechSynthesis;
    vi.spyOn(synth, 'speak').mockImplementation((utterance) => {
      utterances.push(utterance);
      const onstart = utterance.onstart as ((ev: Event) => void) | null;
      onstart?.(new Event('start'));
    });

    const engine = new SpeechEngine(
      synth,
      () => undefined,
      (_index, text) => spoken.push(text),
    );
    engine.configure({
      rate: 1,
      pitch: 1,
      volume: 1,
      voiceURI: '',
      preferPersian: true,
      provider: 'browser',
      autoReadOnEnable: false,
    });

    await engine.play(['اول قدیمی', 'دوم قدیمی']);
    const staleUtterance = utterances[0]!;

    await engine.play(['اول جدید', 'دوم جدید']);
    // Simulate late onend from the superseded first run.
    (staleUtterance.onend as ((ev: Event) => void) | null)?.(new Event('end'));

    expect(spoken).toEqual(['اول قدیمی', 'اول جدید']);
  });

  it('speaks English-only lines via browser TTS even when persian-server is selected', async () => {
    const synth = window.speechSynthesis;
    const speakSpy = vi.spyOn(synth, 'speak').mockImplementation((utterance) => {
      (utterance.onstart as ((ev: Event) => void) | null)?.(new Event('start'));
      (utterance.onend as ((ev: Event) => void) | null)?.(new Event('end'));
    });

    const g = globalThis as unknown as { AudioContext?: unknown };
    const prevAC = g.AudioContext;
    g.AudioContext = class {
      state = 'running';
      resume = async () => undefined;
    };

    try {
      const engine = new SpeechEngine(
        synth,
        () => undefined,
        () => undefined,
      );
      engine.configure({
        rate: 1,
        pitch: 1,
        volume: 1,
        voiceURI: '',
        preferPersian: true,
        provider: 'persian-server',
        autoReadOnEnable: false,
      });

      await engine.play(['Order of The Sinking Star']);
      expect(speakSpy).toHaveBeenCalled();
      const lastUtterance = speakSpy.mock.calls.at(-1)?.[0] as SpeechSynthesisUtterance;
      expect(lastUtterance.text).toBe('Order of The Sinking Star');
      expect(lastUtterance.lang).toMatch(/^en/i);
    } finally {
      g.AudioContext = prevAC;
    }
  });

  it('keeps short English phrases inline by default and splits long ones', () => {
    expect(
      splitMixedLanguageSegments(
        'جاناتان بلو قبل از این با Braid و The Witness ثابت کرده بود که چه نابغه‌ای در سال 2026 است.',
      ),
    ).toEqual([
      {
        text: 'جاناتان بلو قبل از این با Braid و The Witness ثابت کرده بود که چه نابغه‌ای در سال 2026 است.',
        lang: 'fa',
      },
    ]);

    expect(
      splitMixedLanguageSegments('تجربه بازی The Order of the Sinking Star در سال 2026 جذاب است.'),
    ).toEqual([
      { text: 'تجربه بازی', lang: 'fa' },
      { text: 'The Order of the Sinking Star', lang: 'en' },
      { text: 'در سال 2026 جذاب است.', lang: 'fa' },
    ]);
  });

  it('prefetches the next Persian paragraph while the current paragraph is playing', async () => {
    const requested: string[] = [];
    const sendMessageMock = vi.fn(async (msg: { text: string }) => {
      requested.push(msg.text);
      return { ok: true, dataUrl: 'data:audio/wav;base64,UklGRg==' };
    });

    const g = globalThis as unknown as {
      AudioContext?: unknown;
      chrome?: { runtime?: { id?: string; sendMessage?: unknown } };
      fetch?: unknown;
    };
    const prevAC = g.AudioContext;
    const prevChrome = g.chrome;
    const prevFetch = g.fetch;

    let releaseFirstAudio!: () => void;
    let firstAudioStarted = false;
    let seenSecondRequestBeforeFirstEnded = false;

    g.chrome = {
      runtime: { id: 'test-ext', sendMessage: sendMessageMock },
    };
    g.fetch = vi.fn(async () => ({
      ok: true,
      arrayBuffer: async () => new ArrayBuffer(8),
    }));
    g.AudioContext = class {
      state = 'running';
      resume = async () => undefined;
      decodeAudioData = async () => ({ duration: 1 });
      createGain = () => ({ gain: { value: 1 }, connect: () => undefined });
      createBufferSource = () => {
        const src: {
          buffer: unknown;
          playbackRate: { value: number };
          onended: (() => void) | null;
          connect: () => void;
          start: () => void;
          stop: () => void;
          disconnect: () => void;
        } = {
          buffer: null,
          playbackRate: { value: 1 },
          onended: null,
          connect: () => undefined,
          start: () => {
            if (!firstAudioStarted) {
              firstAudioStarted = true;
              queueMicrotask(() => {
                seenSecondRequestBeforeFirstEnded = requested.includes('پاراگراف دوم');
                releaseFirstAudio = () => src.onended?.();
                releaseFirstAudio();
              });
            } else {
              queueMicrotask(() => src.onended?.());
            }
          },
          stop: () => undefined,
          disconnect: () => undefined,
        };
        return src;
      };
    };

    try {
      const engine = new SpeechEngine(
        window.speechSynthesis,
        () => undefined,
        () => undefined,
      );
      engine.configure({
        rate: 1,
        pitch: 1,
        volume: 1,
        voiceURI: '',
        preferPersian: true,
        provider: 'persian-server',
        autoReadOnEnable: false,
      });

      await engine.play(['پاراگراف اول', 'پاراگراف دوم', 'پاراگراف سوم']);
      expect(requested).toEqual(['پاراگراف اول', 'پاراگراف دوم', 'پاراگراف سوم']);
      expect(seenSecondRequestBeforeFirstEnded).toBe(true);
    } finally {
      g.AudioContext = prevAC;
      g.chrome = prevChrome;
      g.fetch = prevFetch;
    }
  });

  it('splits a long first paragraph so initial audio starts faster', () => {
    const longFirst =
      'این جمله اول کوتاه است برای شروع سریع پخش صدا در مرورگر. این جمله دوم طولانی‌تر است که بعد از شروع پخش اول در صف پیش‌پردازش آماده می‌شود و بدون مکث پخش خواهد شد.';
    const res = splitFastFirstChunk([longFirst, 'پاراگراف دوم'], 80);
    expect(res[0]).toBe('این جمله اول کوتاه است برای شروع سریع پخش صدا در مرورگر.');
    expect(res.at(-1)).toBe('پاراگراف دوم');
    expect(res.length).toBeGreaterThanOrEqual(3);
  });

  it('computes RTF safely for valid and invalid durations', () => {
    expect(computeRtf(2000, 4)).toBeCloseTo(0.5, 5);
    expect(computeRtf(5000, 2)).toBeCloseTo(2.5, 5);
    expect(computeRtf(1000, 0)).toBe(0);
    expect(computeRtf(1000, -1)).toBe(0);
    expect(computeRtf(Number.NaN, 2)).toBe(0);
  });

  it('prewarms multiple initial Persian chunks up to TARGET_AHEAD_SEC', async () => {
    const requested: string[] = [];
    const g = globalThis as unknown as {
      chrome?: { runtime?: { id?: string; sendMessage?: unknown } };
    };
    const prevChrome = g.chrome;
    g.chrome = {
      runtime: {
        id: 'test-ext',
        sendMessage: vi.fn(async (msg: { text: string }) => {
          requested.push(msg.text);
          return { ok: true, dataUrl: 'data:audio/wav;base64,UklGRg==' };
        }),
      },
    };

    try {
      const engine = new SpeechEngine(
        window.speechSynthesis,
        () => undefined,
        () => undefined,
      );
      engine.configure({
        rate: 1,
        pitch: 1,
        volume: 1,
        voiceURI: '',
        preferPersian: true,
        provider: 'persian-server',
        autoReadOnEnable: false,
      });

      engine.prewarm([
        'تیتر مقاله برای تست پیش‌گرم کردن',
        'پاراگراف اول مقاله که به اندازه کافی طولانی است و حدود صد کاراکتر دارد.',
        'پاراگراف دوم مقاله که آن هم برای تست پیش‌گرم شدن صف است.',
      ]);
      await new Promise((r) => setTimeout(r, 30));
      expect(requested.length).toBeGreaterThanOrEqual(2);
      expect(requested[0]).toBe('تیتر مقاله برای تست پیش‌گرم کردن');
    } finally {
      g.chrome = prevChrome;
    }
  });
});
