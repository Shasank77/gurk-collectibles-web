/**
 * Customer accounts without passwords: a buyer types their email, gets a sign-in link, and the link sets a signed
 * session cookie. Nothing is stored on our side: a "account" is simply the email address, and their orders are the
 * Stripe checkouts paid with it. Tokens are HMAC-SHA256 signed with ACCOUNT_SECRET (or, when that isn't set, a key
 * derived from the Sheet token, so it works with no new setting).
 */

export const SESSION_COOKIE = "gc_account";
/** Sign-in links work for 20 minutes. */
export const LINK_TTL_MS = 20 * 60 * 1000;
/** Signed-in for 60 days. */
export const SESSION_TTL_MS = 60 * 24 * 60 * 60 * 1000;

type Purpose = "link" | "session";
type Payload = { e: string; p: Purpose; x: number };

const enc = new TextEncoder();

export function normalEmail(v: unknown): string | null {
  const e = String(v ?? "").trim().toLowerCase();
  return e.length <= 254 && /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>".]{2,}$/.test(e) ? e : null;
}

const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

/** The signing key text, or null when accounts can't work (no secret available). */
export async function accountSecret(env: Record<string, string | undefined> = process.env): Promise<string | null> {
  const own = env.ACCOUNT_SECRET?.trim();
  if (own) return own;
  const base = env.INVENTORY_TOKEN?.trim() || env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!base) return null;
  const digest = await crypto.subtle.digest("SHA-256", enc.encode(`gurk-account-v1:${base}`));
  return b64url(new Uint8Array(digest));
}

async function hmac(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64url(new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(data))));
}

export async function signToken(email: string, purpose: Purpose, secret: string, now = Date.now()): Promise<string> {
  const ttl = purpose === "link" ? LINK_TTL_MS : SESSION_TTL_MS;
  const body = b64url(enc.encode(JSON.stringify({ e: email, p: purpose, x: now + ttl } satisfies Payload)));
  return `${body}.${await hmac(secret, body)}`;
}

/** The email in a valid, unexpired token made for `purpose`; null otherwise. */
export async function readToken(token: string | undefined | null, purpose: Purpose, secret: string, now = Date.now()): Promise<string | null> {
  if (!token || token.length > 1000) return null;
  const [body, sig, extra] = token.split(".");
  if (!body || !sig || extra !== undefined) return null;
  const expected = await hmac(secret, body);
  if (sig.length !== expected.length) return null;
  let diff = 0;
  for (let i = 0; i < sig.length; i++) diff |= sig.charCodeAt(i) ^ expected.charCodeAt(i);
  if (diff !== 0) return null;
  try {
    const p = JSON.parse(new TextDecoder().decode(fromB64url(body))) as Payload;
    if (p.p !== purpose || typeof p.x !== "number" || p.x < now) return null;
    return normalEmail(p.e);
  } catch {
    return null;
  }
}

/** Same person? Stripe keeps the email as the buyer typed it, so compare case-insensitively. */
export const sameEmail = (a: string | null | undefined, b: string | null | undefined) =>
  !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();

/** The sign-in email (plain text + simple HTML). */
export function signInEmail(link: string): { subject: string; text: string; html: string } {
  const subject = "Your Gurk Collectibles sign-in link";
  const text = [
    "Hi,",
    "",
    "Here's your link to sign in to your Gurk Collectibles account. It works for 20 minutes:",
    link,
    "",
    "If you didn't ask for this, you can ignore this email. Nobody can sign in without the link.",
    "",
    "Gurk Collectibles, Grafton NSW",
  ].join("\n");
  const html = `<p>Hi,</p><p>Here's your link to sign in to your Gurk Collectibles account. It works for 20 minutes:</p>
<p><a href="${link}" style="display:inline-block;padding:10px 18px;background:#facc15;color:#111;border-radius:8px;text-decoration:none;font-weight:600">Sign in</a></p>
<p style="color:#666;font-size:13px">If you didn't ask for this, you can ignore this email. Nobody can sign in without the link.</p>
<p>Gurk Collectibles, Grafton NSW</p>`;
  return { subject, text, html };
}
