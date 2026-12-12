export type SpeechSegment = {
  text: string;
  lang: 'fa' | 'en';
};

export type LatinPolicy = 'short-inline' | 'split-all';

export type PrepareTextOptions = {
  latinPolicy?: LatinPolicy;
  minPersianChars?: number;
  latinToFa?: Record<string, string>;
};

/**
 * Extensible dictionary for known Latin terms -> Persian pronunciation.
 * Left empty by default until verified against the target TTS model.
 */
export const LATIN_TO_FA: Record<string, string> = {};

const LATIN_PHRASE_RE =
  /[A-Za-z0-9'’.:+\-/]*[A-Za-z][A-Za-z0-9'’.:+\-/]*(?:\s+[A-Za-z0-9'’.:+\-/]*[A-Za-z0-9][A-Za-z0-9'’.:+\-/]*)*/g;

const DEFAULT_MIN_PERSIAN_CHARS = 10;

function countLatinWords(phrase: string): number {
  return phrase
    .trim()
    .split(/\s+/)
    .filter((w) => /[A-Za-z]/.test(w)).length;
}

function replaceKnownLatin(phrase: string, dict: Record<string, string>): string {
  const direct = dict[phrase] ?? dict[phrase.toLowerCase()];
  if (direct) return direct;
  return phrase;
}

function mergeTinyPersianSegments(
  segments: SpeechSegment[],
  minPersianChars: number,
): SpeechSegment[] {
  const merged: SpeechSegment[] = [];
  for (const seg of segments) {
    const prev = merged[merged.length - 1];
    if (seg.lang === 'fa' && prev?.lang === 'fa') {
      prev.text = `${prev.text} ${seg.text}`.replace(/\s+/g, ' ').trim();
      continue;
    }
    merged.push({ ...seg });
  }

  // Prevent standalone tiny Persian connectors (e.g. "و") from triggering a full TTS round-trip.
  const out: SpeechSegment[] = [];
  for (let i = 0; i < merged.length; i += 1) {
    const seg = merged[i]!;
    if (seg.lang === 'fa' && seg.text.length < minPersianChars) {
      const prev = out[out.length - 1];
      if (prev?.lang === 'fa') {
        prev.text = `${prev.text} ${seg.text}`.replace(/\s+/g, ' ').trim();
        continue;
      }
      const next = merged[i + 1];
      if (next?.lang === 'fa') {
        next.text = `${seg.text} ${next.text}`.replace(/\s+/g, ' ').trim();
        continue;
      }
      // Isolated between two long English phrases: skip tiny connector (< 4 chars) rather than
      // burning a full server round-trip for a single word like "و".
      if (seg.text.length < 4 && prev?.lang === 'en' && next?.lang === 'en') {
        continue;
      }
    }
    out.push(seg);
  }
  return out;
}

/**
 * Prepare mixed Persian/English text into ordered speech segments.
 * - `short-inline` (default): Latin phrases < 3 words stay inline in the Persian segment.
 * - `split-all`: every Latin phrase is split out to browser TTS.
 */
export function prepareTextForTts(text: string, options: PrepareTextOptions = {}): SpeechSegment[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (!/[\u0600-\u06FF]/.test(clean)) {
    return [{ text: clean, lang: 'en' }];
  }

  const policy = options.latinPolicy ?? 'short-inline';
  const minPersianChars = options.minPersianChars ?? DEFAULT_MIN_PERSIAN_CHARS;
  const dict = options.latinToFa ?? LATIN_TO_FA;

  const rawSegments: SpeechSegment[] = [];
  let cursor = 0;

  for (const match of clean.matchAll(LATIN_PHRASE_RE)) {
    const start = match.index ?? 0;
    const end = start + match[0].length;
    if (start > cursor) {
      const before = clean.slice(cursor, start).trim();
      if (before && /[\p{L}\p{N}]/u.test(before)) {
        rawSegments.push({ text: before, lang: 'fa' });
      }
    }

    const enPart = match[0].replace(/^[\s.,:;!?]+|[\s.,:;!?]+$/g, '').trim();
    if (enPart && /[A-Za-z]/.test(enPart)) {
      const wordCount = countLatinWords(enPart);
      if (policy === 'short-inline' && wordCount < 3) {
        const replaced = replaceKnownLatin(enPart, dict);
        rawSegments.push({ text: replaced, lang: 'fa' });
      } else {
        rawSegments.push({ text: enPart, lang: 'en' });
      }
    }
    cursor = end;
  }

  if (cursor < clean.length) {
    const tail = clean.slice(cursor).trim();
    if (tail && /[\p{L}\p{N}]/u.test(tail)) {
      rawSegments.push({ text: tail, lang: 'fa' });
    }
  }

  const result = mergeTinyPersianSegments(rawSegments, minPersianChars);
  return result.length > 0 ? result : [{ text: clean, lang: 'fa' }];
}
