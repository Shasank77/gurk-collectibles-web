/**
 * Admin password check shared by the middleware (which guards /admin pages) and requireAdmin() (which every admin
 * server action and admin route calls itself: Next.js server actions can be posted to any path, so the middleware's
 * path check alone isn't enough).
 */

const enc = new TextEncoder();

async function digest(s: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s)));
}

/** Compares two strings in constant time (both are hashed first, so the length doesn't leak either). */
export async function sameSecret(a: string, b: string): Promise<boolean> {
  const [x, y] = await Promise.all([digest(a), digest(b)]);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

/** The password from an HTTP Basic auth header (any username), or null. */
export function basicPassword(header: string | null | undefined): string | null {
  if (!header?.startsWith("Basic ")) return null;
  try {
    const decoded = atob(header.slice(6));
    return decoded.slice(decoded.indexOf(":") + 1);
  } catch {
    return null;
  }
}

/** True when the Basic auth header carries `password`. */
export async function basicAuthOk(header: string | null | undefined, password: string): Promise<boolean> {
  const given = basicPassword(header);
  return given !== null && password !== "" && (await sameSecret(given, password));
}

/**
 * Whether a request may use admin. With no ADMIN_PASSWORD set, admin is closed everywhere except `next dev`.
 */
export async function isAdmin(
  header: string | null | undefined,
  env: Record<string, string | undefined> = process.env,
): Promise<boolean> {
  const password = env.ADMIN_PASSWORD;
  if (!password) return env.NODE_ENV === "development";
  return basicAuthOk(header, password);
}
