import "server-only";
import { cookies } from "next/headers";
import { SESSION_COOKIE, SESSION_TTL_MS, accountSecret, readToken, signToken } from "@/lib/account";

/** The signed-in buyer's email, or null. */
export async function currentEmail(): Promise<string | null> {
  const secret = await accountSecret();
  if (!secret) return null;
  const jar = await cookies();
  return readToken(jar.get(SESSION_COOKIE)?.value, "session", secret);
}

/** Signs the buyer in (only call from a server action or route handler). */
export async function startSession(email: string): Promise<void> {
  const secret = await accountSecret();
  if (!secret) throw new Error("Accounts aren't set up.");
  const jar = await cookies();
  jar.set(SESSION_COOKIE, await signToken(email, "session", secret), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
}

export async function endSession(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}
