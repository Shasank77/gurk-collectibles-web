"use client";

import { useState } from "react";

export function CopyCaption({ caption }: { caption: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(caption);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
      className="rounded-full border border-border px-3 py-1.5 text-sm hover:border-brand"
    >
      {copied ? "Caption copied" : "Copy Instagram caption"}
    </button>
  );
}
