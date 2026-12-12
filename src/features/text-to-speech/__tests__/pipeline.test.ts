import { describe, expect, it, vi } from 'vitest';
import { TtsPipeline, type TtsPipelineItem } from '@/features/text-to-speech/pipeline';

function fakeBuffer(duration: number): AudioBuffer {
  return { duration } as unknown as AudioBuffer;
}

describe('TtsPipeline', () => {
  it('starts prefetching immediately on start() and respects targetAheadSec', async () => {
    const fetched: string[] = [];
    const pipeline = new TtsPipeline({
      targetAheadSec: 10,
      maxParallel: 1,
      fetchAudio: async (text) => {
        fetched.push(text);
        return `data:audio/wav;base64,${text}`;
      },
      decode: async () => fakeBuffer(6),
    });

    const items: TtsPipelineItem[] = [
      { text: 'a', lang: 'fa', paragraphIndex: 0 },
      { text: 'b', lang: 'fa', paragraphIndex: 1 },
      { text: 'c', lang: 'fa', paragraphIndex: 2 },
      { text: 'd', lang: 'fa', paragraphIndex: 3 },
    ];

    pipeline.start(items);
    // Allow background pump to fetch 2 items (2 * 6s = 12s >= 10s targetAheadSec).
    await new Promise((r) => setTimeout(r, 20));
    expect(fetched).toEqual(['a', 'b']);

    const first = await pipeline.next();
    expect(first?.kind).toBe('audio');
    expect(first?.item.text).toBe('a');
  });

  it('respects maxParallel concurrency', async () => {
    let inFlight = 0;
    let maxSeen = 0;
    const pipeline = new TtsPipeline({
      targetAheadSec: 30,
      maxParallel: 2,
      fetchAudio: async (text) => {
        inFlight += 1;
        maxSeen = Math.max(maxSeen, inFlight);
        await new Promise((r) => setTimeout(r, 15));
        inFlight -= 1;
        return text;
      },
      decode: async () => fakeBuffer(5),
    });

    pipeline.start([
      { text: '1', lang: 'fa', paragraphIndex: 0 },
      { text: '2', lang: 'fa', paragraphIndex: 1 },
      { text: '3', lang: 'fa', paragraphIndex: 2 },
      { text: '4', lang: 'fa', paragraphIndex: 3 },
    ]);

    await new Promise((r) => setTimeout(r, 60));
    expect(maxSeen).toBe(2);
  });

  it('discards stale results after cancel()', async () => {
    let resolveFetch!: (val: string) => void;
    const pipeline = new TtsPipeline({
      fetchAudio: () =>
        new Promise<string>((resolve) => {
          resolveFetch = resolve;
        }),
      decode: async () => fakeBuffer(5),
    });

    pipeline.start([{ text: 'old', lang: 'fa', paragraphIndex: 0 }]);
    const pending = pipeline.next();
    pipeline.cancel();
    resolveFetch('late');

    expect(await pending).toBeNull();
  });

  it('retries once on error and falls back to browser without stopping pipeline', async () => {
    const attempts = new Map<string, number>();
    const pipeline = new TtsPipeline({
      targetAheadSec: 20,
      fetchAudio: async (text) => {
        const count = (attempts.get(text) ?? 0) + 1;
        attempts.set(text, count);
        if (text === 'bad') throw new Error('network_fail');
        return text;
      },
      decode: async () => fakeBuffer(4),
    });

    pipeline.start([
      { text: 'bad', lang: 'fa', paragraphIndex: 0 },
      { text: 'good', lang: 'fa', paragraphIndex: 1 },
    ]);

    const first = await pipeline.next();
    expect(first).toEqual({
      kind: 'browser',
      item: { text: 'bad', lang: 'fa', paragraphIndex: 0 },
      fallbackFromError: true,
    });
    expect(attempts.get('bad')).toBe(2);

    const second = await pipeline.next();
    expect(second?.kind).toBe('audio');
    expect(second?.item.text).toBe('good');
  });

  it('releases consumed buffers to respect maxBufferSec', async () => {
    const pipeline = new TtsPipeline({
      targetAheadSec: 20,
      maxBufferSec: 12,
      fetchAudio: vi.fn(async (text) => text),
      decode: async () => fakeBuffer(6),
    });

    pipeline.start([
      { text: '1', lang: 'fa', paragraphIndex: 0 },
      { text: '2', lang: 'fa', paragraphIndex: 1 },
      { text: '3', lang: 'fa', paragraphIndex: 2 },
    ]);

    await new Promise((r) => setTimeout(r, 20));
    expect(pipeline.getBufferedDurationSec()).toBe(12);

    await pipeline.next(); // consumes 1
    await pipeline.next(); // releases 1, consumes 2
    await new Promise((r) => setTimeout(r, 20));
    expect(pipeline.getBufferedDurationSec()).toBeLessThanOrEqual(12);
  });
});
