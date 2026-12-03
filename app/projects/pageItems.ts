/**
 * Page numbers for the projects pagination: the first and last page, the current one ±1,
 * and "…" for gaps. Near either end four numbers show, and a gap of one page shows that page
 * instead of "…". 7 pages or fewer: all of them.
 *   page 1 of 15 → 1 2 3 4 … 15,  page 7 → 1 … 6 7 8 … 15,  page 15 → 1 … 12 13 14 15
 */
export function pageItems(page: number, pageCount: number): (number | '…')[] {
  if (pageCount <= 7) return Array.from({ length: pageCount }, (_, i) => i + 1);
  let start = Math.max(2, page - 1);
  let end = Math.min(pageCount - 1, page + 1);
  if (page <= 3) [start, end] = [2, 4];
  if (page >= pageCount - 2) [start, end] = [pageCount - 3, pageCount - 1];

  const items: (number | '…')[] = [1];
  if (start > 3) items.push('…');
  else if (start === 3) items.push(2);
  for (let i = start; i <= end; i++) items.push(i);
  if (end < pageCount - 2) items.push('…');
  else if (end === pageCount - 2) items.push(pageCount - 1);
  items.push(pageCount);
  return items;
}
