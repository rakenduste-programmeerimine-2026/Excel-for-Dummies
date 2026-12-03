import { colLetter } from './colLetter';
import type { ExportData } from './types';

export const HEADER_ROW = 4;
export const FIRST_DATA_ROW = HEADER_ROW + 1;

export type SheetLayout = ReturnType<typeof sheetLayout>;

/**
 * Columns: Nr | [Kuupäev] | Kirjeldus | [extra columns…] | [Kogus | Ühik] | Ühiku hind | Summa
 * Kuupäev only appears when a row has a date; Kogus and Ühik only when a row uses them
 * (quantity × price, or a percent row, which keeps its percent in the Kogus cell).
 * Everything to the right of a missing column shifts left, so always use these numbers and letters.
 */
export function sheetLayout(extraColumnCount: number, rows: Pick<ExportData['rows'][number], 'date' | 'calc_type'>[]) {
  const hasDate = rows.some((row) => row.date);
  const hasQuantity = rows.some((row) => row.calc_type !== 'fixed');
  let next = 1;
  const no = next++;
  const date = hasDate ? next++ : null;
  const description = next++;
  const firstExtra = next;
  next += extraColumnCount;
  const quantity = hasQuantity ? next++ : null;
  const unit = hasQuantity ? next++ : null;
  const unitPrice = next++;
  const total = next;
  const lastDataRow = FIRST_DATA_ROW + rows.length - 1; // < FIRST_DATA_ROW when there are no rows
  const totalsStart = Math.max(lastDataRow, HEADER_ROW) + 2; // one empty row below the table
  return {
    col: { no, date, description, firstExtra, quantity, unit, unitPrice, total },
    letter: { quantity: quantity === null ? null : colLetter(quantity), unitPrice: colLetter(unitPrice), total: colLetter(total) },
    columnCount: total,
    firstDataRow: FIRST_DATA_ROW,
    lastDataRow,
    totalsRow: { subtotal: totalsStart, taxRate: totalsStart + 1, tax: totalsStart + 2, total: totalsStart + 3 },
  };
}
