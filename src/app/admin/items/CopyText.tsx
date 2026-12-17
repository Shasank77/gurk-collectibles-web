"use client";

import { useState } from "react";

/** A button that copies `text` and says so for two seconds. */
export function CopyText({ text, label, done }: { text: string; label: string; done: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
      className="rounded-full border border-border px-3 py-1.5 text-sm hover:border-brand"
    >
      {copied ? done : label}
    </button>
  );
}
