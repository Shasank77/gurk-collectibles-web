import "server-only";

export type PhotoUpload = { name: string; mimeType: string; data: string };

export type AddListing = {
  action: "add";
  item: string;
  type: string;
  condition: string;
  status: "In stock" | "Listed";
  cost?: number | null;
  listPrice?: number | null;
  notes?: string;
  description?: string;
  photos: PhotoUpload[];
};

/** A photo in its final position: one already saved (url) or a new upload. */
export type PhotoEntry = { url: string } | PhotoUpload;

export const MAX_PHOTOS = 5;

export type ListingStatus = "In stock" | "Listed" | "Sold" | "Keep (PC)" | "Reserved" | "Removed";

export type UpdateListing = {
  action: "update";
  sku: string;
  item?: string;
  condition?: string;
  description?: string;
  status?: ListingStatus;
  /** Your cost. Refused by the script if that cell holds a formula. */
  cost?: number | null;
  /** Market value (AUD). Refused by the script if that cell holds a formula. */
  marketValue?: number | null;
  listPrice?: number | null;
  soldPrice?: number | null;
  soldDate?: string;
  postage?: number | null;
  fees?: number | null;
  notes?: string;
  /** Added to the end of the row's notes instead of replacing them. */
  appendNote?: string;
  addPhotos?: PhotoUpload[];
  /** Replaces all photos, in this order (at most MAX_PHOTOS). */
  photos?: PhotoEntry[];
};

/** Checkout hold: all or nothing, under the Apps Script lock. Every SKU must still be Listed or In stock. */
export type ReserveRequest = { action: "reserve"; skus: string[] };

/** Ends a checkout hold. Only rows still Reserved go back to `status`. */
export type ReleaseRequest = { action: "release"; items: { sku: string; status: "Listed" | "In stock" }[] };

export type ReserveResult = { taken?: string[]; prev?: Record<string, string>; released?: string[]; skipped?: string[] };

/** Copies a row as another unit of the same item: new SKU <base>-N, In stock. */
export type DuplicateListing = { action: "duplicate"; sku: string };

/** Fills the Sheet's "Stock image" column for up to `limit` English singles that have no photos. */
export type StockImagesRequest = { action: "stockImages"; limit?: number };

export type StockImagesResult = { filled: number; notFound: number; failed: number; remaining: number; missing?: string[] };

/** Replaces the Sheet's "Sales" tab (created if missing) with these rows, header first. */
export type SalesWrite = { action: "sales"; rows: (string | number)[][] };

/** A "Sell us your collection" enquiry: saved to the Sheet's "Buy enquiries" tab and emailed to the shop. */
export type EnquiryRequest = {
  action: "enquiry";
  enquiry: { name: string; email: string; phone: string; location: string; kinds: string[]; cardCount: string; details: string; askingPrice: string };
};

/** Sends an email from the shop's Google account (sign-in links, order notices). Rate-limited in the script. */
export type MailRequest = { action: "mail"; to: string; subject: string; text: string; html?: string };

type Result = { ok?: boolean; sku?: string; error?: string; photos?: string[] } & Partial<StockImagesResult> & ReserveResult;

/** Sends a change to the Inventory Sheet through the Apps Script web app (doPost). */
export async function writeSheet(
  body: AddListing | UpdateListing | DuplicateListing | StockImagesRequest | SalesWrite | MailRequest | EnquiryRequest | ReserveRequest | ReleaseRequest,
): Promise<{ ok?: boolean; sku: string; photos?: string[] } & Partial<StockImagesResult> & ReserveResult> {
  const url = process.env.INVENTORY_SOURCE_URL?.trim();
  const token = process.env.INVENTORY_TOKEN?.trim();
  if (!url || !token) throw new Error("The Sheet isn't connected (INVENTORY_SOURCE_URL / INVENTORY_TOKEN missing).");

  const res = await fetch(`${url}${url.includes("?") ? "&" : "?"}token=${encodeURIComponent(token)}`, {
    method: "POST",
    // text/plain avoids a CORS preflight-style rejection by Apps Script; it parses the JSON itself.
    headers: { "content-type": "text/plain;charset=utf-8" },
    body: JSON.stringify(body),
    redirect: "follow",
    cache: "no-store",
  });
  const text = await res.text();
  let out: Result;
  try {
    out = JSON.parse(text) as Result;
  } catch {
    throw new Error(
      /doPost|Script function not found/i.test(text)
        ? "The Apps Script is an older version without doPost. Paste the new Code.gs and deploy a New version."
        : `Unexpected reply from the Sheet (HTTP ${res.status}).`,
    );
  }
  if (out.error) throw new Error(out.error);
  return { ...out, sku: out.sku ?? ("sku" in body ? body.sku : ""), photos: out.photos };
}
