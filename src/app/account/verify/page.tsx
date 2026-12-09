import type { Metadata } from "next";
import Link from "next/link";
import { confirmSignIn } from "../actions";
import { accountSecret, readToken } from "@/lib/account";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Sign in", robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ t?: string }> };

/**
 * The link from the email. Signing in takes a button press (a POST) rather than happening on page load, so email
 * security scanners that open links can't use it up or sign anyone in.
 */
export default async function Verify({ searchParams }: Props) {
  const { t } = await searchParams;
  const secret = await accountSecret();
  const email = secret && t ? await readToken(t, "link", secret) : null;
  return (
    <div className="max-w-md space-y-4">
      <h1 className="text-3xl font-bold">Sign in</h1>
      {email ? (
        <form action={confirmSignIn} className="space-y-3">
          <input type="hidden" name="t" value={t} />
          <p className="text-muted">Signing in as {email}.</p>
          <button className="rounded-full bg-brand text-brand-ink font-semibold px-5 py-2 hover:opacity-90">Sign in to my account</button>
        </form>
      ) : (
        <p className="text-muted">
          This sign-in link has expired. Links work for 20 minutes.{" "}
          <Link href="/account" className="underline">
            Get a new link
          </Link>
          .
        </p>
      )}
    </div>
  );
}
