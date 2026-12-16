import "server-only";
import { stripeKeyMode } from "@/lib/site";

/** Minimal Stripe REST client over fetch (works on Cloudflare Workers, no SDK needed). */

type Params = Record<string, unknown>;

/** Flattens nested objects/arrays into Stripe's form encoding: a[b][0][c]=v. */
export function toForm(params: Params, prefix = "", out = new URLSearchParams()): URLSearchParams {
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (Array.isArray(v)) v.forEach((item, i) => (typeof item === "object" ? toForm(item as Params, `${key}[${i}]`, out) : out.append(`${key}[${i}]`, String(item))));
    else if (typeof v === "object") toForm(v as Params, key, out);
    else out.append(key, String(v));
  }
  return out;
}

function secretKey(): string {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) throw new Error("Stripe isn't set up (STRIPE_SECRET_KEY missing).");
  return key;
}

/** True for a test key (sk_test_, rk_test_): the cart then shows the test-card note. Never true for a live key. */
export const isTestMode = () => stripeKeyMode() === "test";

export async function stripe<T = Record<string, unknown>>(method: "GET" | "POST", path: string, params: Params = {}): Promise<T> {
  const form = toForm(params);
  const url = `https://api.stripe.com/v1/${path}${method === "GET" && form.size ? `?${form}` : ""}`;
  const res = await fetch(url, {
    method,
    headers: { authorization: `Bearer ${secretKey()}`, "content-type": "application/x-www-form-urlencoded" },
    body: method === "POST" ? form : undefined,
    cache: "no-store",
  });
  const body = (await res.json()) as T & { error?: { message?: string } };
  if (!res.ok) throw new Error(`Stripe: ${body.error?.message ?? `HTTP ${res.status}`}`);
  return body;
}

const enc = new TextEncoder();

/** Verifies a Stripe-Signature header (HMAC-SHA256 of "t.payload"), rejecting events older than 5 minutes. */
export async function verifyStripeSignature(payload: string, header: string | null, secret: string, now = Date.now()): Promise<boolean> {
  if (!header) return false;
  const parts = Object.fromEntries(header.split(",").map((p) => p.split("=") as [string, string]));
  const t = Number(parts.t);
  const signatures = header.split(",").filter((p) => p.startsWith("v1=")).map((p) => p.slice(3));
  if (!t || !signatures.length || Math.abs(now / 1000 - t) > 300) return false;
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, enc.encode(`${t}.${payload}`));
  const expected = [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return signatures.some((s) => s.length === expected.length && timingSafeEqual(s, expected));
}

function timingSafeEqual(a: string, b: string) {
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
