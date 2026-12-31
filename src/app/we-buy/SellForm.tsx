"use client";

import { useActionState } from "react";
import { submitCollection, type SellFormState } from "./actions";

const initial: SellFormState = { ok: false, message: "" };
const input = "w-full rounded-lg border border-border bg-surface px-3 py-2";

function Field({ label, name, error, children }: { label: string; name: string; error?: string; children?: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-sm font-medium">{label}</span>
      {children ?? <input name={name} className={input} />}
      {error && <span className="text-sm text-brand">{error}</span>}
    </label>
  );
}

export function SellForm() {
  const [state, action, pending] = useActionState(submitCollection, initial);
  if (state.ok) return <p className="rounded-2xl glass p-4">{state.message}</p>;
  const e = state.errors ?? {};
  return (
    <form action={action} className="space-y-4 max-w-xl">
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Name" name="name" error={e.name} />
        <Field label="Email" name="email" error={e.email}><input name="email" type="email" className={input} /></Field>
        <Field label="Phone (optional)" name="phone" />
        <Field label="Suburb and state" name="location" error={e.location} />
      </div>
      <fieldset className="space-y-1">
        <legend className="text-sm font-medium">What do you have?</legend>
        <div className="flex flex-wrap gap-4 text-sm">
          {["singles", "graded", "sealed", "bulk"].map((k) => (
            <label key={k} className="flex items-center gap-2 py-1"><input className="size-4" type="checkbox" name="kinds" value={k} />{k[0].toUpperCase() + k.slice(1)}</label>
          ))}
        </div>
      </fieldset>
      <Field label="Rough number of cards" name="cardCount" />
      <Field label="Tell us about it (sets, highlights, condition)" name="details" error={e.details}>
        <textarea name="details" rows={5} className={input} />
      </Field>
      <Field label="Asking price (optional)" name="askingPrice" />
      <p className="text-sm text-muted">Photos: after you send this, we&apos;ll reply by email so you can attach photos of the binder pages or key cards.</p>
      {state.message && <p className="text-sm text-brand">{state.message}</p>}
      <button disabled={pending} className="rounded-full bg-brand text-brand-ink px-6 py-3 font-medium disabled:opacity-60">
        {pending ? "Sending…" : "Send my list"}
      </button>
    </form>
  );
}
