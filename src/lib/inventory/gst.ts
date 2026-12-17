/**
 * GST for a BAS quarter, from the Inventory Sheet's sold rows. An estimate to check before lodging, not the BAS itself:
 * - G1 (total sales) and 1A (GST on sales) come from each sold row's Sold price, which includes GST.
 * - 1B (GST credits) here covers only selling fees and postage on those rows. Stock you bought and other business
 *   costs aren't in the Sheet with a date, so their credits are missing and the real 1B is higher.
 * - Postage that website buyers paid isn't in the Sheet either, so it's not in G1 or 1A.
 */
import { gstIn } from "./fees";
import { feesFor, isSold } from "./metrics";
import type { InventoryRow } from "./parse";

export type Quarter = { id: string; start: string; end: string; label: string };

const pad = (n: number) => String(n).padStart(2, "0");
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** The BAS quarter (Jul–Sep, Oct–Dec, Jan–Mar, Apr–Jun) holding a yyyy-mm-dd day. id is its first month, yyyy-mm. */
export function quarterOf(day: string): Quarter {
  const y = Number(day.slice(0, 4));
  const m = Number(day.slice(5, 7));
  const first = Math.floor((m - 1) / 3) * 3 + 1;
  const last = first + 2;
  const lastDay = new Date(Date.UTC(y, last, 0)).getUTCDate();
  return {
    id: `${y}-${pad(first)}`,
    start: `${y}-${pad(first)}-01`,
    end: `${y}-${pad(last)}-${pad(lastDay)}`,
    label: `${MONTHS[first - 1]}–${MONTHS[last - 1]} ${y}`,
  };
}

/** This quarter and the `n - 1` before it, newest first. */
export function recentQuarters(today: string, n = 5): Quarter[] {
  const out: Quarter[] = [];
  let q = quarterOf(today);
  for (let i = 0; i < n; i++) {
    out.push(q);
    const d = new Date(`${q.start}T00:00:00Z`);
    d.setUTCDate(0); // last day of the previous quarter
    q = quarterOf(d.toISOString().slice(0, 10));
  }
  return out;
}

export type GstLine = {
  date: string;
  sku: string;
  item: string;
  channel: "Website" | "Other";
  sale: number;
  gstOnSale: number;
  fees: number;
  gstOnFees: number;
  postage: number;
  gstOnPostage: number;
};

export type GstSummary = { quarter: Quarter; lines: GstLine[]; g1: number; gstOnSales: number; credits: number; net: number };

const sum = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) * 100) / 100;

export function gstForQuarter(rows: InventoryRow[], q: Quarter): GstSummary {
  const lines: GstLine[] = rows
    .filter((r) => isSold(r) && r.soldPrice !== null && r.soldDate && r.soldDate >= q.start && r.soldDate <= q.end)
    .sort((a, b) => a.soldDate!.localeCompare(b.soldDate!) || a.sku.localeCompare(b.sku))
    .map((r) => {
      const fees = feesFor(r);
      const postage = r.postage ?? 0;
      return {
        date: r.soldDate!,
        sku: r.sku,
        item: r.item,
        channel: /website order/i.test(r.notes) ? "Website" : "Other",
        sale: r.soldPrice!,
        gstOnSale: gstIn(r.soldPrice!),
        fees,
        gstOnFees: gstIn(fees),
        postage,
        gstOnPostage: gstIn(postage),
      };
    });
  const gstOnSales = sum(lines.map((l) => l.gstOnSale));
  const credits = sum(lines.map((l) => l.gstOnFees + l.gstOnPostage));
  return { quarter: q, lines, g1: sum(lines.map((l) => l.sale)), gstOnSales, credits, net: Math.round((gstOnSales - credits) * 100) / 100 };
}

const cell = (v: string | number) => {
  const s = String(v);
  // Quote anything with a comma or quote, and stop spreadsheet apps reading a cell as a formula.
  const safe = /^[=+\-@]/.test(s) && typeof v === "string" ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export function gstCsv(g: GstSummary): string {
  const header = ["Sold date", "SKU", "Item", "Channel", "Sale (inc GST)", "GST on sale", "Fees (inc GST)", "GST on fees", "Postage (inc GST)", "GST on postage"];
  const body = g.lines.map((l) => [l.date, l.sku, l.item, l.channel, l.sale, l.gstOnSale, l.fees, l.gstOnFees, l.postage, l.gstOnPostage]);
  const totals = [
    [],
    ["G1 Total sales", "", "", "", g.g1],
    ["1A GST on sales", "", "", "", g.gstOnSales],
    ["1B GST credits (fees and postage only)", "", "", "", g.credits],
    ["Net GST payable (estimate)", "", "", "", g.net],
  ];
  return [header, ...body, ...totals].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}
