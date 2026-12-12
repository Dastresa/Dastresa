import type { PersianTtsTimings } from '@/core/api/persian-tts';

export const TARGET_AHEAD_SEC = 25;
export const MAX_PARALLEL = 1;
export const MAX_BUFFER_SEC = 60;

export type TtsPipelineItem = {
  text: string;
  lang: 'fa' | 'en';
  paragraphIndex: number;
};

export type TtsFetchResult =
  ArrayBuffer | string | { dataUrl: string; timings?: PersianTtsTimings };

export type TtsReadyItem =
  | {
      kind: 'audio';
      item: TtsPipelineItem;
      buffer: AudioBuffer;
      durationSec: number;
      timings?: PersianTtsTimings;
    }
  | {
      kind: 'browser';
      item: TtsPipelineItem;
      fallbackFromError?: boolean;
    };

export type TtsPipelineOptions = {
  targetAheadSec?: number;
  maxParallel?: number;
  maxBufferSec?: number;
  fetchAudio: (text: string) => Promise<TtsFetchResult>;
  decode: (
    raw: ArrayBuffer | string,
    text: string,
    timings?: PersianTtsTimings,
  ) => Promise<AudioBuffer>;
};

type SlotState = {
  promise?: Promise<TtsReadyItem>;
  result?: TtsReadyItem;
  inFlight: boolean;
  released: boolean;
};

export class TtsPipeline {
  private readonly targetAheadSec: number;
  private readonly maxParallel: number;
  private readonly maxBufferSec: number;
  private readonly fetchAudio: TtsPipelineOptions['fetchAudio'];
  private readonly decode: TtsPipelineOptions['decode'];

  private items: TtsPipelineItem[] = [];
  private slots: SlotState[] = [];
  private cursor = 0;
  private runId = 0;
  private activeWorkers = 0;
  private cancelled = false;

  constructor(options: TtsPipelineOptions) {
    this.targetAheadSec = options.targetAheadSec ?? TARGET_AHEAD_SEC;
    this.maxParallel = Math.max(1, options.maxParallel ?? MAX_PARALLEL);
    this.maxBufferSec = Math.max(1, options.maxBufferSec ?? MAX_BUFFER_SEC);
    this.fetchAudio = options.fetchAudio;
    this.decode = options.decode;
  }

  start(items: TtsPipelineItem[]): number {
    const myRun = ++this.runId;
    this.cancelled = false;
    this.items = items;
    this.slots = items.map(() => ({ inFlight: false, released: false }));
    this.cursor = 0;
    this.activeWorkers = 0;
    this.pump(myRun);
    return myRun;
  }

  cancel(): void {
    this.runId += 1;
    this.cancelled = true;
    this.releaseAll();
  }

  getCursor(): number {
    return this.cursor;
  }

  getBufferedDurationSec(): number {
    let total = 0;
    for (const slot of this.slots) {
      if (!slot.released && slot.result?.kind === 'audio') {
        total += slot.result.durationSec;
      }
    }
    return total;
  }

  async next(): Promise<TtsReadyItem | null> {
    const myRun = this.runId;
    if (this.cancelled || this.cursor >= this.items.length) return null;

    const idx = this.cursor;
    this.cursor += 1;

    // Release previously consumed audio buffers to stay under MAX_BUFFER_SEC.
    if (idx > 0) {
      this.releaseSlot(idx - 1);
    }

    const slot = this.slots[idx];
    const item = this.items[idx];
    if (!slot || !item) return null;

    if (item.lang === 'en') {
      const browserItem: TtsReadyItem = { kind: 'browser', item };
      slot.result = browserItem;
      this.pump(myRun);
      return browserItem;
    }

    if (slot.result) {
      this.pump(myRun);
      return slot.result;
    }

    if (!slot.promise) {
      slot.promise = this.processItem(idx, myRun);
    }
    this.pump(myRun);

    const res = await slot.promise;
    if (this.cancelled || myRun !== this.runId) return null;
    this.pump(myRun);
    return res;
  }

  releaseSlot(index: number): void {
    const slot = this.slots[index];
    if (!slot) return;
    slot.released = true;
    slot.result = undefined;
    slot.promise = undefined;
  }

  private releaseAll(): void {
    for (let i = 0; i < this.slots.length; i += 1) {
      this.releaseSlot(i);
    }
  }

  private readyAheadSec(): number {
    let sec = 0;
    for (let i = this.cursor; i < this.slots.length; i += 1) {
      const slot = this.slots[i];
      if (slot && !slot.released && slot.result?.kind === 'audio') {
        sec += slot.result.durationSec;
      }
    }
    return sec;
  }

  private pump(myRun: number): void {
    if (this.cancelled || myRun !== this.runId) return;

    while (this.activeWorkers < this.maxParallel) {
      if (this.readyAheadSec() >= this.targetAheadSec) break;
      if (this.getBufferedDurationSec() >= this.maxBufferSec) break;

      const nextIdx = this.findNextUnstartedIndex();
      if (nextIdx < 0) break;

      const slot = this.slots[nextIdx]!;
      slot.inFlight = true;
      this.activeWorkers += 1;

      const p = this.processItem(nextIdx, myRun);
      slot.promise = p;
      void p.finally(() => {
        if (myRun === this.runId) {
          this.activeWorkers = Math.max(0, this.activeWorkers - 1);
          this.pump(myRun);
        }
      });
    }
  }

  private findNextUnstartedIndex(): number {
    for (let i = this.cursor; i < this.items.length; i += 1) {
      const item = this.items[i]!;
      const slot = this.slots[i]!;
      if (item.lang === 'en') continue;
      if (!slot.released && !slot.result && !slot.promise && !slot.inFlight) {
        return i;
      }
    }
    return -1;
  }

  private async processItem(index: number, myRun: number): Promise<TtsReadyItem> {
    const item = this.items[index]!;
    const slot = this.slots[index]!;

    for (let attempt = 0; attempt < 2; attempt += 1) {
      if (this.cancelled || myRun !== this.runId) {
        return { kind: 'browser', item };
      }
      try {
        const fetched = await this.fetchAudio(item.text);
        if (this.cancelled || myRun !== this.runId) {
          return { kind: 'browser', item };
        }
        const raw =
          typeof fetched === 'string' || fetched instanceof ArrayBuffer ? fetched : fetched.dataUrl;
        const timings =
          typeof fetched === 'object' && !(fetched instanceof ArrayBuffer)
            ? fetched.timings
            : undefined;
        const buffer = await this.decode(raw, item.text, timings);
        if (this.cancelled || myRun !== this.runId) {
          return { kind: 'browser', item };
        }
        const ready: TtsReadyItem = {
          kind: 'audio',
          item,
          buffer,
          durationSec: Math.max(0.1, buffer.duration || 0),
          timings,
        };
        slot.result = ready;
        slot.inFlight = false;
        return ready;
      } catch {
        // Retry once on transient error, then fall back to browser TTS for this item.
      }
    }

    const fallback: TtsReadyItem = { kind: 'browser', item, fallbackFromError: true };
    slot.result = fallback;
    slot.inFlight = false;
    return fallback;
  }
}
