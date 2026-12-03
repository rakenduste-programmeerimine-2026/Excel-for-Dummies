import { describe, expect, it } from 'vitest';
import { pageItems } from '@/app/projects/pageItems';

describe('pageItems', () => {
  it('shows every page when there are 7 or fewer', () => {
    expect(pageItems(1, 1)).toEqual([1]);
    expect(pageItems(4, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('first, last, current ±1 and "…" for gaps (15 pages)', () => {
    expect(pageItems(1, 15)).toEqual([1, 2, 3, 4, '…', 15]);
    expect(pageItems(3, 15)).toEqual([1, 2, 3, 4, '…', 15]);
    expect(pageItems(7, 15)).toEqual([1, '…', 6, 7, 8, '…', 15]);
    expect(pageItems(13, 15)).toEqual([1, '…', 12, 13, 14, 15]);
    expect(pageItems(15, 15)).toEqual([1, '…', 12, 13, 14, 15]);
  });

  it('shows the page itself instead of "…" for a one-page gap', () => {
    expect(pageItems(4, 15)).toEqual([1, 2, 3, 4, 5, '…', 15]);
    expect(pageItems(12, 15)).toEqual([1, '…', 11, 12, 13, 14, 15]);
    expect(pageItems(4, 8)).toEqual([1, 2, 3, 4, 5, '…', 8]); // 6–7 is a two-page gap
  });

  it('always includes the current page, once, in order', () => {
    for (let count = 1; count <= 30; count++) {
      for (let page = 1; page <= count; page++) {
        const numbers = pageItems(page, count).filter((n): n is number => n !== '…');
        expect(numbers).toContain(page);
        expect(numbers).toEqual([...new Set(numbers)].sort((a, b) => a - b));
        expect(numbers[0]).toBe(1);
        expect(numbers.at(-1)).toBe(count);
      }
    }
  });
});
