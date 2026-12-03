import type { Metadata } from "next";
import { AddForm } from "./AddForm";

export const metadata: Metadata = { title: "Add listing" };

export default function AddPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-3xl font-bold">Add listing</h1>
        <p className="text-sm text-muted">Saves a new row in the Inventory Sheet with the next SKU. Photos go to Google Drive and show on the shop.</p>
      </div>
      <AddForm />
    </div>
  );
}
