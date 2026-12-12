export const TTS_CACHE_DB_NAME = 'dastresa-tts-cache';
export const TTS_CACHE_STORE_NAME = 'audio';
export const TTS_CACHE_MAX_ENTRIES = 500;
export const TTS_CACHE_MAX_BYTES = 50 * 1024 * 1024;
export const TTS_CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export type TtsCacheEntry = {
  key: string;
  bytes: ArrayBuffer;
  mime: string;
  createdAt: number;
  lastUsedAt: number;
  size: number;
};

export type TtsCacheOptions = {
  maxEntries?: number;
  maxBytes?: number;
  ttlMs?: number;
  idb?: IDBFactory;
  now?: () => number;
};

export async function computeTtsCacheKey(text: string, ttsParams: unknown): Promise<string> {
  const input = `${text}|${JSON.stringify(ttsParams)}`;
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function idbReq<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('idb_request_error'));
  });
}

function idbTxDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('idb_tx_error'));
    tx.onabort = () => reject(tx.error ?? new Error('idb_tx_abort'));
  });
}

export class TtsAudioCache {
  private readonly maxEntries: number;
  private readonly maxBytes: number;
  private readonly ttlMs: number;
  private readonly idb: IDBFactory | undefined;
  private readonly now: () => number;
  private dbPromise: Promise<IDBDatabase | null> | null = null;

  constructor(options: TtsCacheOptions = {}) {
    this.maxEntries = options.maxEntries ?? TTS_CACHE_MAX_ENTRIES;
    this.maxBytes = options.maxBytes ?? TTS_CACHE_MAX_BYTES;
    this.ttlMs = options.ttlMs ?? TTS_CACHE_TTL_MS;
    this.idb = options.idb ?? (typeof indexedDB !== 'undefined' ? indexedDB : undefined);
    this.now = options.now ?? (() => Date.now());
  }

  private openDb(): Promise<IDBDatabase | null> {
    if (!this.idb) return Promise.resolve(null);
    if (this.dbPromise) return this.dbPromise;

    const factory = this.idb;
    this.dbPromise = new Promise<IDBDatabase | null>((resolve) => {
      try {
        const req = factory.open(TTS_CACHE_DB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(TTS_CACHE_STORE_NAME)) {
            const store = db.createObjectStore(TTS_CACHE_STORE_NAME, { keyPath: 'key' });
            store.createIndex('lastUsedAt', 'lastUsedAt', { unique: false });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    return this.dbPromise;
  }

  async get(key: string): Promise<{ bytes: ArrayBuffer; mime: string } | null> {
    try {
      const db = await this.openDb();
      if (!db) return null;

      const tx = db.transaction(TTS_CACHE_STORE_NAME, 'readwrite');
      const store = tx.objectStore(TTS_CACHE_STORE_NAME);
      const entry = await idbReq<TtsCacheEntry | undefined>(store.get(key));
      if (!entry) {
        await idbTxDone(tx);
        return null;
      }

      const ts = this.now();
      if (ts - entry.createdAt > this.ttlMs) {
        store.delete(key);
        await idbTxDone(tx);
        return null;
      }

      entry.lastUsedAt = ts;
      store.put(entry);
      await idbTxDone(tx);
      return { bytes: entry.bytes, mime: entry.mime };
    } catch {
      return null;
    }
  }

  async put(key: string, bytes: ArrayBuffer, mime: string): Promise<void> {
    try {
      const db = await this.openDb();
      if (!db) return;

      const ts = this.now();
      const entry: TtsCacheEntry = {
        key,
        bytes,
        mime,
        createdAt: ts,
        lastUsedAt: ts,
        size: bytes.byteLength,
      };

      const tx = db.transaction(TTS_CACHE_STORE_NAME, 'readwrite');
      const store = tx.objectStore(TTS_CACHE_STORE_NAME);
      store.put(entry);

      const all = await idbReq<TtsCacheEntry[]>(store.getAll());
      const live: TtsCacheEntry[] = [];
      for (const item of all) {
        if (ts - item.createdAt > this.ttlMs) {
          store.delete(item.key);
        } else {
          live.push(item);
        }
      }

      live.sort((a, b) => a.lastUsedAt - b.lastUsedAt);
      let totalBytes = live.reduce((acc, item) => acc + item.size, 0);
      let count = live.length;

      for (const victim of live) {
        if (count <= this.maxEntries && totalBytes <= this.maxBytes) break;
        if (victim.key === key && count === 1) break;
        store.delete(victim.key);
        count -= 1;
        totalBytes -= victim.size;
      }

      await idbTxDone(tx);
    } catch {
      // Silent fallback when IndexedDB is unavailable or quota-blocked.
    }
  }

  async clear(): Promise<void> {
    try {
      const db = await this.openDb();
      if (!db) return;
      const tx = db.transaction(TTS_CACHE_STORE_NAME, 'readwrite');
      tx.objectStore(TTS_CACHE_STORE_NAME).clear();
      await idbTxDone(tx);
    } catch {
      // ignore
    }
  }
}
