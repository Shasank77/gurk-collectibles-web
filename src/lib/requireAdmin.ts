import "server-only";
import { headers } from "next/headers";
import { isAdmin } from "@/lib/adminAuth";

/** Call at the top of every admin server action. Throws when the request doesn't carry the admin password. */
export async function requireAdmin(): Promise<void> {
  const h = await headers();
  if (!(await isAdmin(h.get("authorization")))) throw new Error("Admin password required.");
}
