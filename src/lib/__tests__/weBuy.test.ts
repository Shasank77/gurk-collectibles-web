import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const writeSheet = vi.fn();
vi.mock("@/lib/inventory/write", () => ({ writeSheet: (...a: unknown[]) => writeSheet(...a) }));

import { submitCollection } from "@/app/we-buy/actions";

function form(extra: Record<string, string> = {}) {
  const f = new FormData();
  const base = { name: "Sam", email: "sam@example.com", location: "Grafton NSW", details: "About 300 cards, some holos" };
  for (const [k, v] of Object.entries({ ...base, ...extra })) f.set(k, v);
  f.append("kinds", "bulk");
  return f;
}
const empty = { ok: false, message: "" };

describe("sell-us enquiries", () => {
  beforeEach(() => {
    writeSheet.mockReset();
    vi.spyOn(console, "info").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("sends the enquiry to the Sheet and never logs personal details", async () => {
    writeSheet.mockResolvedValue({ ok: true });
    const res = await submitCollection(empty, form());
    expect(res.ok).toBe(true);
    expect(writeSheet).toHaveBeenCalledWith({
      action: "enquiry",
      enquiry: expect.objectContaining({ name: "Sam", email: "sam@example.com", kinds: ["bulk"] }),
    });
    expect(console.info).not.toHaveBeenCalled();
  });

  it("quietly drops bot posts that fill the hidden field", async () => {
    const res = await submitCollection(empty, form({ website: "spam.example" }));
    expect(res.ok).toBe(true);
    expect(writeSheet).not.toHaveBeenCalled();
  });

  it("falls back to emailing the shop when the Apps Script is older", async () => {
    process.env.SUPPORT_EMAIL = "shop@example.com";
    writeSheet.mockRejectedValueOnce(new Error("Unknown action: enquiry")).mockResolvedValueOnce({ ok: true });
    const res = await submitCollection(empty, form());
    expect(res.ok).toBe(true);
    expect(writeSheet).toHaveBeenLastCalledWith(expect.objectContaining({ action: "mail", to: expect.any(String) }));
  });

  it("tells the seller when it could not be sent", async () => {
    writeSheet.mockRejectedValue(new Error("Sheet write failed (500)"));
    const res = await submitCollection(empty, form());
    expect(res.ok).toBe(false);
    expect(res.message).toMatch(/Instagram/);
    const logged = JSON.stringify(vi.mocked(console.error).mock.calls);
    expect(logged).not.toContain("sam@example.com");
  });
});
