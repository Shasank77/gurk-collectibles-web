"use client";

export function PrintButton() {
  return (
    <button onClick={() => window.print()} className="rounded-full bg-brand text-brand-ink px-5 py-2 font-medium">
      Print
    </button>
  );
}
