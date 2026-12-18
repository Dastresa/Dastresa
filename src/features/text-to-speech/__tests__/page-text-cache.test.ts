import { afterEach, describe, expect, it, vi } from 'vitest';
import * as pageText from '@/features/text-to-speech/page-text';
import {
  clearPageTextCache,
  getCachedPageParagraphs,
} from '@/features/text-to-speech/page-text-cache';

describe('page-text-cache', () => {
  afterEach(() => {
    clearPageTextCache();
    vi.restoreAllMocks();
  });

  it('caches extracted paragraphs until DOM mutates', async () => {
    document.body.innerHTML =
      '<article><h1>عنوان مقاله</h1><p>این بند اول مقاله است و باید خوانده شود چون داخل تگ article قرار دارد و به اندازه کافی بلند است.</p></article>';
    const spy = vi.spyOn(pageText, 'collectArticleParagraphs');

    const first = getCachedPageParagraphs(document);
    const second = getCachedPageParagraphs(document);

    expect(first.some((p) => p.includes('این بند اول مقاله است'))).toBe(true);
    expect(second).toBe(first);
    expect(spy).toHaveBeenCalledTimes(1);

    const p = document.createElement('p');
    p.textContent =
      'پاراگراف دوم پس از تغییر صفحه اضافه شد و باید کش قبلی را باطل کند تا دوباره خوانده شود.';
    document.querySelector('article')?.appendChild(p);
    // MutationObserver fires asynchronously on microtask.
    await Promise.resolve();

    const third = getCachedPageParagraphs(document);
    expect(third.some((p) => p.includes('پاراگراف دوم پس از تغییر صفحه اضافه شد'))).toBe(true);
    expect(spy).toHaveBeenCalledTimes(2);
  });
});
