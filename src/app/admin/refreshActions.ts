"use server";

import { requireAdmin } from "@/lib/requireAdmin";
import { clearCatalogueCache } from "@/lib/catalogue";

/** Drops the shop's cached copy of the Sheet so the website shows Sheet edits straight away. Changes no data. */
export async function refreshShop(): Promise<string> {
  await requireAdmin();
  clearCatalogueCache();
  return new Date().toLocaleTimeString("en-AU", { timeZone: "Australia/Sydney", hour: "numeric", minute: "2-digit" });
}
