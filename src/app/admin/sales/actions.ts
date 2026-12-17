"use server";

import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/requireAdmin";
import { clearCatalogueCache } from "@/lib/catalogue";
import { loadInventory } from "@/lib/inventory/source";
import { writeSheet } from "@/lib/inventory/write";
import { parseTargets, salesToRows, sydneyDay, toDay, type Sale } from "@/lib/sales";

const back = (msg: string) => redirect(`/admin/sales?msg=${encodeURIComponent(msg)}`);

async function save(sales: Sale[], done: string) {
  let msg = done;
  try {
    await writeSheet({ action: "sales", rows: salesToRows(sales) });
    clearCatalogueCache();
  } catch (e) {
    const m = (e as Error).message;
    msg = /unknown action/i.test(m)
      ? "The Apps Script is an older version without sales. Paste the new Code.gs and deploy a New version."
      : `Couldn't save: ${m}`;
  }
  back(msg);
}

/** The sale described by the form, or an error message. */
function fromForm(form: FormData): Sale | string {
  const name = String(form.get("name") ?? "").trim().slice(0, 60);
  const percent = Number(String(form.get("percent") ?? "").replace(/[%\s]/g, ""));
  const scope = String(form.get("scope") ?? "all");
  const starts = toDay(form.get("starts"));
  const ends = toDay(form.get("ends"));
  if (!name) return "Give the sale a name, e.g. Christmas sale.";
  if (!Number.isFinite(percent) || percent <= 0 || percent > 90) return "% off must be between 1 and 90.";
  if (starts && ends && ends < starts) return "The end date is before the start date.";
  const items = parseTargets(String(form.get("items") ?? ""));
  const categories = form.getAll("categories").map(String);
  const target =
    scope === "all"
      ? { all: true, categories: [], skus: [] }
      : scope === "categories"
        ? { all: false, categories, skus: [] }
        : { all: false, categories: [], skus: items.skus };
  if (!target.all && !target.categories.length && !target.skus.length)
    return scope === "categories" ? "Tick at least one category." : "Add at least one SKU, e.g. S013, P055.";
  const ex = parseTargets(String(form.get("except") ?? ""));
  return { name, percent: Math.round(percent * 100) / 100, ...target, except: [...ex.categories, ...ex.skus], starts, ends };
}

async function current(): Promise<Sale[]> {
  return (await loadInventory()).sales;
}

export async function addSale(form: FormData) {
  await requireAdmin();
  const sale = fromForm(form);
  if (typeof sale === "string") back(sale);
  else await save([...(await current()), sale], `Saved "${sale.name}". Shop pages update straight away, product pages within 5 minutes.`);
}

/** End now (keeps it in the list as ended) or delete it from the Sales tab. */
export async function changeSale(form: FormData) {
  await requireAdmin();
  const i = Number(form.get("index"));
  const op = String(form.get("op") ?? "");
  const sales = await current();
  const s = sales[i];
  if (!s || s.name !== String(form.get("name") ?? "")) back("That sale changed in the Sheet. Try again.");
  if (op === "delete") return save(sales.filter((_, j) => j !== i), `Deleted "${s.name}".`);
  if (op === "end") {
    // Ended = its last day was yesterday (Sydney).
    const y = new Date(`${sydneyDay()}T12:00:00Z`);
    y.setUTCDate(y.getUTCDate() - 1);
    const ends = y.toISOString().slice(0, 10);
    return save(
      sales.map((x, j) => (j === i ? { ...x, ends, starts: x.starts && x.starts > ends ? ends : x.starts } : x)),
      `Ended "${s.name}". Normal prices are back.`,
    );
  }
  back("Nothing changed.");
}
