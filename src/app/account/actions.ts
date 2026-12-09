"use server";

import { redirect } from "next/navigation";
import { accountSecret, normalEmail, readToken, sameEmail, signInEmail, signToken } from "@/lib/account";
import { currentEmail, endSession, startSession } from "@/lib/accountSession";
import { getOrder, setCancelRequested } from "@/lib/adminOrders";
import { writeSheet } from "@/lib/inventory/write";
import { orderStatus } from "@/lib/orderLabels";
import { site } from "@/lib/site";

/** Emails a sign-in link. Always lands on "check your email", whether or not the address has orders. */
export async function sendSignInLink(form: FormData) {
  // Bots fill every field; people never see this one.
  if (String(form.get("website") ?? "")) redirect("/account?sent=1");
  const email = normalEmail(form.get("email"));
  if (!email) redirect("/account?err=email");
  const secret = await accountSecret();
  if (!secret) redirect("/account?err=setup");
  const link = `${site.url}/account/verify?t=${await signToken(email, "link", secret)}`;
  try {
    await writeSheet({ action: "mail", to: email, ...signInEmail(link) });
  } catch (e) {
    console.error("[account] sign-in email", e);
    redirect("/account?err=send");
  }
  redirect(`/account?sent=1`);
}

/** The button on the link's page: checks the link again and signs in. */
export async function confirmSignIn(form: FormData) {
  const secret = await accountSecret();
  const email = secret ? await readToken(String(form.get("t") ?? ""), "link", secret) : null;
  if (!email) redirect("/account?err=expired");
  await startSession(email);
  redirect("/account");
}

export async function signOut() {
  await endSession();
  redirect("/account");
}

/** Buyer asks to cancel an order that hasn't shipped. Notes it on the order and emails the shop. */
export async function requestCancel(form: FormData) {
  const id = String(form.get("id") ?? "");
  const email = await currentEmail();
  if (!email) redirect("/account");
  const o = await getOrder(id);
  if (!o || !sameEmail(o.email, email) || !o.paymentIntent) redirect("/account");
  const back = `/account/orders/${encodeURIComponent(id)}`;
  if (orderStatus(o).id !== "packing") redirect(`${back}?msg=too-late`);
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Australia/Sydney" });
  const reason = String(form.get("reason") ?? "").trim().slice(0, 500);
  await setCancelRequested(o.paymentIntent, today);
  if (site.supportEmail) {
    const text = [
      `${o.name} (${o.email}) asked to cancel order ${o.ref} on ${today}.`,
      reason ? `Reason: ${reason}` : "No reason given.",
      "",
      `Items: ${o.items.map((l) => `${l.sku} ${l.name}`).join("; ")}`,
      `Paid: $${o.total.toFixed(2)}`,
      "",
      "Don't post it. Refund it in Stripe (Payments, this payment, Refund) and set the items back to Listed in admin.",
      `${site.url}/admin/orders`,
    ].join("\n");
    await writeSheet({ action: "mail", to: site.supportEmail, subject: `Cancel request: ${o.ref}`, text }).catch((e) =>
      console.error("[account] cancel email", e),
    );
  }
  redirect(`${back}?msg=cancel`);
}
