"use server";

import { writeSheet } from "@/lib/inventory/write";
import { site } from "@/lib/site";

export type SellFormState = { ok: boolean; message: string; errors?: Record<string, string> };

const KINDS = ["singles", "graded", "sealed", "bulk"] as const;

/**
 * Validates a "sell us your collection" enquiry and sends it to the Sheet's "Buy enquiries" tab, which also emails it
 * to the shop. With an older Apps Script (no "enquiry" action) it is emailed to SUPPORT_EMAIL instead. Personal details
 * are never written to the logs.
 */
export async function submitCollection(_prev: SellFormState, form: FormData): Promise<SellFormState> {
  const thanks = { ok: true, message: "Thanks! We'll reply with an offer, usually within 2 days." };
  // Bots fill every field; people never see this one.
  if (String(form.get("website") ?? "")) return thanks;
  const get = (k: string) => String(form.get(k) ?? "").trim();
  const data = {
    name: get("name"),
    email: get("email"),
    phone: get("phone"),
    location: get("location"),
    kinds: form.getAll("kinds").map(String).filter((k) => (KINDS as readonly string[]).includes(k)),
    cardCount: get("cardCount"),
    details: get("details"),
    askingPrice: get("askingPrice"),
  };

  const errors: Record<string, string> = {};
  if (!data.name) errors.name = "Please add your name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) errors.email = "Please add a valid email.";
  if (!data.location) errors.location = "Please add your suburb and state.";
  if (data.details.length < 10) errors.details = "Tell us a little about the collection.";
  if (Object.keys(errors).length) return { ok: false, message: "Please fix the highlighted fields.", errors };

  try {
    await sendEnquiry(data);
  } catch (e) {
    console.error("[we-buy] enquiry not delivered:", e instanceof Error ? e.message : "unknown error");
    return { ok: false, message: `Sorry, we couldn't send that just now. Please try again, or message us on Instagram @${site.instagram}.` };
  }
  return thanks;
}

type Enquiry = { name: string; email: string; phone: string; location: string; kinds: string[]; cardCount: string; details: string; askingPrice: string };

async function sendEnquiry(data: Enquiry) {
  try {
    await writeSheet({ action: "enquiry", enquiry: data });
  } catch (e) {
    if (!(e instanceof Error && /unknown action/i.test(e.message)) || !site.supportEmail) throw e;
    const text = Object.entries(data)
      .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(", ") : v}`)
      .join("\n");
    await writeSheet({ action: "mail", to: site.supportEmail, subject: `Sell-us enquiry: ${data.name.slice(0, 60)}`, text });
  }
}
