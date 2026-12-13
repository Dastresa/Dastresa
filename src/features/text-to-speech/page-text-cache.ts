import { HOST_ROOT_ID } from '@/core/constants';
import { collectArticleParagraphs } from '@/features/text-to-speech/page-text';

let cachedUrl = '';
let cachedParagraphs: string[] | null = null;
let dirty = true;
let observer: MutationObserver | null = null;
let idleScheduled = false;

function currentUrl(doc: Document): string {
  return doc.location?.href ?? '';
}

function attachInvalidationObserver(doc: Document): void {
  if (observer || typeof MutationObserver === 'undefined' || !doc.body) return;
  observer = new MutationObserver((mutations) => {
    const externalChange = mutations.some((m) => {
      const target = m.target as Element | null;
      return !target?.closest?.(`#${HOST_ROOT_ID}`);
    });
    if (!externalChange) return;
    dirty = true;
    observer?.disconnect();
    observer = null;
  });
  observer.observe(doc.body, { childList: true, subtree: true });
}

/**
 * Returns cached article paragraphs for the current page if still fresh,
 * otherwise extracts and caches them in tab memory.
 */
export function getCachedPageParagraphs(doc: Document = document): string[] {
  const url = currentUrl(doc);
  if (!dirty && cachedParagraphs && cachedUrl === url) {
    return cachedParagraphs;
  }
  const paragraphs = collectArticleParagraphs(doc);
  cachedUrl = url;
  cachedParagraphs = paragraphs;
  dirty = false;
  attachInvalidationObserver(doc);
  return paragraphs;
}

/**
 * Schedules a low-priority background extraction of the page's readable text
 * during browser idle time so clicking "Speak" does not wait on DOM parsing.
 */
export function scheduleIdlePageTextCache(doc: Document = document): void {
  if (idleScheduled) return;
  idleScheduled = true;

  const run = () => {
    idleScheduled = false;
    getCachedPageParagraphs(doc);
  };

  const win = doc.defaultView as
    | (Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number })
    | null;
  if (win && typeof win.requestIdleCallback === 'function') {
    win.requestIdleCallback(run, { timeout: 2000 });
  } else {
    setTimeout(run, 400);
  }
}

export function clearPageTextCache(): void {
  cachedUrl = '';
  cachedParagraphs = null;
  dirty = true;
  idleScheduled = false;
  observer?.disconnect();
  observer = null;
}
