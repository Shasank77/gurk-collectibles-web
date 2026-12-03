"use server";

export type SellFormState = { ok: boolean; message: string; errors?: Record<string, string> };

const KINDS = ["singles", "graded", "sealed", "bulk"] as const;

/**
 * Validates a "sell us your collection" enquiry.
 * Phase 1: logs the enquiry only. Before launch, send it by email (e.g. a free Resend tier) or write it to the Sheet.
 */
export async function submitCollection(_prev: SellFormState, form: FormData): Promise<SellFormState> {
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

  console.info("[we-buy] enquiry", { ...data, receivedAt: new Date().toISOString() });
  return { ok: true, message: "Thanks! We'll reply with an offer, usually within 2 days." };
}
