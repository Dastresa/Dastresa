import { describe, expect, it } from 'vitest';
import { SelectionCapture, selectionToParagraphs } from '@/features/text-to-speech/selection';

describe('selectionToParagraphs', () => {
  it('returns empty for blank input', () => {
    expect(selectionToParagraphs('   ')).toEqual([]);
  });

  it('keeps a single block as one paragraph', () => {
    expect(selectionToParagraphs('سلام دنیا  این یک تست است')).toEqual([
      'سلام دنیا این یک تست است',
    ]);
  });

  it('splits on blank lines', () => {
    expect(selectionToParagraphs('اولین بند\n\nدومین بند')).toEqual(['اولین بند', 'دومین بند']);
  });

  it('keeps a single-newline selection as one paragraph for continuous reading', () => {
    expect(selectionToParagraphs('جمله اول.\nجمله دوم.')).toEqual(['جمله اول. جمله دوم.']);
  });

  it('preserves cached selection when clicking inside #Dastresa-toolbar-host', async () => {
    document.body.innerHTML = `<p id="target">متن انتخاب شده برای تست</p><div id="Dastresa-toolbar-host" data-Dastresa="toolbar"></div>`;
    const p = document.getElementById('target')!;
    const host = document.getElementById('Dastresa-toolbar-host')!;
    const capture = new SelectionCapture(document, window);
    capture.start();

    const range = document.createRange();
    range.selectNodeContents(p);
    const sel = window.getSelection()!;
    sel.removeAllRanges();
    sel.addRange(range);
    document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
    expect(capture.paragraphs()).toEqual(['متن انتخاب شده برای تست']);

    // Clicking toolbar collapses selection; cache must survive.
    sel.removeAllRanges();
    host.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await Promise.resolve();
    expect(capture.paragraphs()).toEqual(['متن انتخاب شده برای تست']);
    capture.stop();
  });

  it('captures live DOM selection even if text was selected before listening started', () => {
    document.body.innerHTML = `<p id="pre">متن انتخاب شده قبل از فعال‌سازی</p>`;
    const p = document.getElementById('pre')!;
    const range = document.createRange();
    range.selectNodeContents(p);
    const sel = window.getSelection()!;
    sel.removeAllRanges();
    sel.addRange(range);

    const capture = new SelectionCapture(document, window);
    expect(capture.paragraphs()).toEqual(['متن انتخاب شده قبل از فعال‌سازی']);
  });
});
