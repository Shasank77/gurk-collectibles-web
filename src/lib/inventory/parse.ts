/** One row of the "Inventory" tab of the Google Sheet (the master record, rulebook R1). */
export type InventoryRow = {
  sku: string;
  item: string;
  type: string;
  condition: string;
  status: string;
  cost: number | null;
  marketValue: number | null;
  listPrice: number | null;
  compsChecked: string;
  listedDate: string | null;
  soldPrice: number | null;
  soldDate: string | null;
  /** As entered in the Sheet. Empty means "use the eBay formula" (see fees.ts). */
  fees: number | null;
  postage: number | null;
  notes: string;
  /** Optional "Photos" column: image URLs separated by spaces, commas or new lines. */
  photos: string;
  /** Optional "Description" column: public text shown on the product page. */
  description: string;
  /** Optional "Stock image" column: an official card scan URL (or "none"), used only when there are no photos. */
  stockImage: string;
};

/** Header text in the Sheet -> field. Matched by prefix, case-insensitive, so small renames don't break it. */
const HEADERS: [string, keyof InventoryRow][] = [
  ["sku", "sku"],
  ["item", "item"],
  ["type", "type"],
  ["condition", "condition"],
  ["status", "status"],
  ["cost", "cost"],
  ["market value", "marketValue"],
  ["list price", "listPrice"],
  ["comps", "compsChecked"],
  ["listed date", "listedDate"],
  ["sold price", "soldPrice"],
  ["sold date", "soldDate"],
  ["selling fees", "fees"],
  ["postage", "postage"],
  ["notes", "notes"],
  ["photo", "photos"],
  ["description", "description"],
  ["stock image", "stockImage"],
];

const NUMBER_FIELDS = new Set<keyof InventoryRow>(["cost", "marketValue", "listPrice", "soldPrice", "fees", "postage"]);
const DATE_FIELDS = new Set<keyof InventoryRow>(["listedDate", "soldDate"]);

function toNumber(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  const n = Number(String(v).replace(/[$,\s]/g, ""));
  return Number.isFinite(n) ? n : null;
}

/** Accepts ISO strings ("2026-12-03" or full timestamps) and returns YYYY-MM-DD in Sydney time. */
function toDate(v: unknown): string | null {
  if (v === null || v === undefined || v === "") return null;
  const s = String(v);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("en-CA", { timeZone: "Australia/Sydney" });
}

/**
 * Turns the Sheet's grid (header row first) into typed rows. Rows without a SKU are skipped.
 * Throws if the header row doesn't have SKU and Status, so a broken Sheet is loud, not silent.
 */
export function parseInventory(values: unknown[][]): InventoryRow[] {
  const headerIndex = values.findIndex((r) => String(r?.[0] ?? "").trim().toLowerCase() === "sku");
  if (headerIndex < 0) throw new Error("Inventory sheet: header row with 'SKU' not found");
  const header = values[headerIndex].map((h) => String(h ?? "").trim().toLowerCase());

  const columns = new Map<keyof InventoryRow, number>();
  for (const [prefix, field] of HEADERS) {
    const i = header.findIndex((h) => h.startsWith(prefix));
    if (i >= 0 && !columns.has(field)) columns.set(field, i);
  }
  if (!columns.has("status")) throw new Error("Inventory sheet: 'Status' column not found");

  const rows: InventoryRow[] = [];
  for (const r of values.slice(headerIndex + 1)) {
    const sku = String(r?.[columns.get("sku")!] ?? "").trim();
    if (!sku) continue;
    const row = {} as Record<keyof InventoryRow, unknown>;
    for (const [, field] of HEADERS) {
      const i = columns.get(field);
      const raw = i === undefined ? null : r[i];
      row[field] = NUMBER_FIELDS.has(field) ? toNumber(raw) : DATE_FIELDS.has(field) ? toDate(raw) : String(raw ?? "").trim();
    }
    row.sku = sku;
    rows.push(row as InventoryRow);
  }
  return rows;
}
