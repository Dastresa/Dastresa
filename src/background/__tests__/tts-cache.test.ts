import { describe, expect, it } from 'vitest';
import { computeTtsCacheKey, TtsAudioCache, type TtsCacheEntry } from '@/background/tts-cache';

function createFakeIdb(): IDBFactory {
  const store = new Map<string, TtsCacheEntry>();

  const makeReq = <T>(fn: () => T): IDBRequest<T> => {
    const req = {
      result: undefined as unknown as T,
      error: null as DOMException | null,
      onsuccess: null as ((ev: Event) => void) | null,
      onerror: null as ((ev: Event) => void) | null,
    };
    queueMicrotask(() => {
      try {
        req.result = fn();
        req.onsuccess?.(new Event('success'));
      } catch (err) {
        req.error = err as DOMException;
        req.onerror?.(new Event('error'));
      }
    });
    return req as unknown as IDBRequest<T>;
  };

  const db = {
    objectStoreNames: { contains: () => true },
    createObjectStore: () => ({ createIndex: () => undefined }),
    transaction: () => {
      const tx = {
        oncomplete: null as ((ev: Event) => void) | null,
        onerror: null as ((ev: Event) => void) | null,
        onabort: null as ((ev: Event) => void) | null,
        objectStore: () => ({
          get: (key: string) => makeReq(() => store.get(key)),
          getAll: () => makeReq(() => Array.from(store.values())),
          put: (entry: TtsCacheEntry) => {
            store.set(entry.key, { ...entry });
          },
          delete: (key: string) => {
            store.delete(key);
          },
          clear: () => {
            store.clear();
          },
        }),
      };
      queueMicrotask(() => {
        setTimeout(() => tx.oncomplete?.(new Event('complete')), 0);
      });
      return tx as unknown as IDBTransaction;
    },
  };

  return {
    open: () => {
      const req = {
        result: db,
        onupgradeneeded: null as ((ev: Event) => void) | null,
        onsuccess: null as ((ev: Event) => void) | null,
        onerror: null as ((ev: Event) => void) | null,
      };
      queueMicrotask(() => {
        req.onupgradeneeded?.(new Event('upgradeneeded'));
        req.onsuccess?.(new Event('success'));
      });
      return req as unknown as IDBOpenDBRequest;
    },
  } as unknown as IDBFactory;
}

describe('TtsAudioCache', () => {
  it('computes deterministic SHA-256 keys that vary with ttsParams', async () => {
    const k1 = await computeTtsCacheKey('سلام', { pauseSec: 0.12 });
    const k2 = await computeTtsCacheKey('سلام', { pauseSec: 0.12 });
    const k3 = await computeTtsCacheKey('سلام', { pauseSec: 0.3 });
    expect(k1).toHaveLength(64);
    expect(k1).toBe(k2);
    expect(k1).not.toBe(k3);
  });

  it('stores, retrieves, and clears cached audio bytes', async () => {
    const cache = new TtsAudioCache({ idb: createFakeIdb() });
    const buf = new Uint8Array([1, 2, 3, 4]).buffer;

    await cache.put('k1', buf, 'audio/wav');
    const hit = await cache.get('k1');
    expect(hit?.mime).toBe('audio/wav');
    expect(new Uint8Array(hit!.bytes)).toEqual(new Uint8Array([1, 2, 3, 4]));

    await cache.clear();
    expect(await cache.get('k1')).toBeNull();
  });

  it('evicts least-recently-used entries when maxEntries or maxBytes is exceeded', async () => {
    let clock = 1000;
    const cache = new TtsAudioCache({
      idb: createFakeIdb(),
      maxEntries: 2,
      maxBytes: 10,
      now: () => clock,
    });

    await cache.put('k1', new Uint8Array(4).buffer, 'audio/wav');
    clock += 10;
    await cache.put('k2', new Uint8Array(4).buffer, 'audio/wav');
    clock += 10;
    // Touch k1 so k2 becomes the LRU victim.
    await cache.get('k1');
    clock += 10;
    await cache.put('k3', new Uint8Array(4).buffer, 'audio/wav');

    expect(await cache.get('k2')).toBeNull();
    expect(await cache.get('k1')).not.toBeNull();
    expect(await cache.get('k3')).not.toBeNull();
  });

  it('expires entries past TTL and falls back silently when IndexedDB is unavailable', async () => {
    let clock = 1000;
    const cache = new TtsAudioCache({
      idb: createFakeIdb(),
      ttlMs: 50,
      now: () => clock,
    });

    await cache.put('k1', new Uint8Array(2).buffer, 'audio/wav');
    clock += 100;
    expect(await cache.get('k1')).toBeNull();

    const noIdb = new TtsAudioCache({ idb: undefined });
    await expect(noIdb.put('k1', new Uint8Array(2).buffer, 'audio/wav')).resolves.toBeUndefined();
    expect(await noIdb.get('k1')).toBeNull();
  });
});
