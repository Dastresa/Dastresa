import { describe, expect, it } from 'vitest';
import { prepareTextForTts } from '@/core/api/tts-text';

describe('prepareTextForTts', () => {
  it('keeps Persian-only text as a single fa segment', () => {
    expect(prepareTextForTts('این یک متن کاملاً فارسی است.')).toEqual([
      { text: 'این یک متن کاملاً فارسی است.', lang: 'fa' },
    ]);
  });

  it('keeps English-only text as a single en segment', () => {
    expect(prepareTextForTts('Order of The Sinking Star')).toEqual([
      { text: 'Order of The Sinking Star', lang: 'en' },
    ]);
    expect(prepareTextForTts('Braid')).toEqual([{ text: 'Braid', lang: 'en' }]);
  });

  it('keeps short Latin phrases (< 3 words) inline in the Persian request', () => {
    const sample =
      'جاناتان بلو قبل از این با Braid و The Witness ثابت کرده بود که چه نابغه‌ای در سال 2026 است.';
    expect(prepareTextForTts(sample)).toEqual([{ text: sample, lang: 'fa' }]);
  });

  it('splits long Latin phrases (>= 3 words) to browser TTS while keeping numbers in Persian', () => {
    const sample = 'تجربه بازی The Order of the Sinking Star در سال 2026 بسیار جذاب است.';
    expect(prepareTextForTts(sample)).toEqual([
      { text: 'تجربه بازی', lang: 'fa' },
      { text: 'The Order of the Sinking Star', lang: 'en' },
      { text: 'در سال 2026 بسیار جذاب است.', lang: 'fa' },
    ]);
  });

  it('supports latinPolicy: split-all and avoids standalone tiny Persian connectors', () => {
    const sample = 'جاناتان بلو با Braid و The Witness معروف شد.';
    expect(prepareTextForTts(sample, { latinPolicy: 'split-all' })).toEqual([
      { text: 'جاناتان بلو با', lang: 'fa' },
      { text: 'Braid', lang: 'en' },
      { text: 'The Witness', lang: 'en' },
      { text: 'معروف شد.', lang: 'fa' },
    ]);
  });

  it('replaces known short Latin terms when latinToFa provides an entry', () => {
    const sample = 'پخش با API سریع‌تر است.';
    expect(prepareTextForTts(sample, { latinToFa: { API: 'ای‌پی‌آی' } })).toEqual([
      { text: 'پخش با ای‌پی‌آی سریع‌تر است.', lang: 'fa' },
    ]);
  });
});
