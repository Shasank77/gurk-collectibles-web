/**
 * The "your order is on its way" email, sent from the shop's Google account (the Apps Script "mail" action, the same
 * one that sends sign-in links) when an order is marked shipped in admin. SHIPPED_EMAIL="off" in Cloudflare stops it.
 */
import { trackingUrl, type Order } from "@/lib/orderLabels";
import { site } from "@/lib/site";

/** Where we note what was emailed, on the order's PaymentIntent, so a repeat "Mark shipped" doesn't email twice. */
export const MAILED_KEY = "gurk_ship_mailed";

/** On unless SHIPPED_EMAIL is "off" (or "false"). */
export const shippedEmailOn = () => !/^(off|false|no|0)$/i.test(process.env.SHIPPED_EMAIL?.trim() ?? "");

/**
 * Should this shipment be emailed? Not without a buyer email, and not again for the same tracking number. A new
 * tracking number after an Undo does go out, so the buyer has the right one. `mailed` is what MAILED_KEY holds.
 */
export function shouldMail(email: string, tracking: string, mailed: string | undefined): boolean {
  if (!/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(email.trim())) return false;
  if (!mailed) return true;
  return mailed !== (tracking || "-");
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Subject, plain text and simple HTML for one shipped order. */
export function shippedEmail(o: Pick<Order, "ref" | "name" | "items">, tracking: string): { subject: string; text: string; html: string } {
  const first = o.name.trim().split(/\s+/)[0] ?? "";
  const hi = first ? `Hi ${first},` : "Hi,";
  const url = tracking ? trackingUrl(tracking) : "";
  const items = o.items.map((i) => i.name).filter(Boolean);
  const subject = `Your Gurk Collectibles order ${o.ref} is on its way`;
  const trackLine = tracking
    ? `Track it with Australia Post (tracking number ${tracking}):\n${url}`
    : "It went as a letter, which has no tracking. Letters usually arrive within a week.";
  const text = [
    hi,
    "",
    `Your order ${o.ref} is packed and in the post.`,
    "",
    trackLine,
    "",
    ...(items.length ? ["In the parcel:", ...items.map((n) => `- ${n}`), ""] : []),
    `Questions? Reply to this email${site.supportEmail ? ` or write to ${site.supportEmail}` : ""}.`,
    "",
    "Thanks for buying from us,",
    "Gurk Collectibles, Grafton NSW",
    site.url,
  ].join("\n");
  const html = `<p>${esc(hi)}</p><p>Your order <strong>${esc(o.ref)}</strong> is packed and in the post.</p>
${
  tracking
    ? `<p><a href="${esc(url)}" style="display:inline-block;padding:10px 18px;background:#facc15;color:#111;border-radius:8px;text-decoration:none;font-weight:600">Track your parcel</a></p>
<p style="color:#666;font-size:13px">Australia Post tracking number: ${esc(tracking)}</p>`
    : `<p>It went as a letter, which has no tracking. Letters usually arrive within a week.</p>`
}
${items.length ? `<p>In the parcel:</p><ul>${items.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>` : ""}
<p>Questions? Reply to this email${site.supportEmail ? ` or write to ${esc(site.supportEmail)}` : ""}.</p>
<p>Thanks for buying from us,<br>Gurk Collectibles, Grafton NSW<br><a href="${esc(site.url)}">${esc(site.url.replace(/^https?:\/\//, ""))}</a></p>`;
  return { subject, text, html };
}
