import type { Metadata } from "next";
import { SavedList } from "@/components/Saved";

export const metadata: Metadata = { title: "Saved items", robots: { index: false, follow: true } };

export default function SavedPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Saved items</h1>
        <p className="text-muted mt-1">Kept on this device only. One-of-a-kind cards can sell any time, so don&apos;t wait too long.</p>
      </div>
      <SavedList />
    </div>
  );
}
