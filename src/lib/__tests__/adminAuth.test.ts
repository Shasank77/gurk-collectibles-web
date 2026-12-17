import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { basicAuthOk, basicPassword, isAdmin, sameSecret } from "../adminAuth";

const basic = (user: string, pass: string) => `Basic ${btoa(`${user}:${pass}`)}`;

describe("admin password", () => {
  it("compares secrets exactly", async () => {
    expect(await sameSecret("hunter2", "hunter2")).toBe(true);
    expect(await sameSecret("hunter2", "hunter3")).toBe(false);
    expect(await sameSecret("hunter2", "hunter22")).toBe(false);
  });

  it("reads the password from a Basic header with any username", async () => {
    expect(basicPassword(basic("anyone", "pa:ss"))).toBe("pa:ss");
    expect(basicPassword("Bearer x")).toBeNull();
    expect(basicPassword("Basic %%%")).toBeNull();
    expect(await basicAuthOk(basic("x", "secret"), "secret")).toBe(true);
    expect(await basicAuthOk(basic("x", "wrong"), "secret")).toBe(false);
    expect(await basicAuthOk(null, "secret")).toBe(false);
  });

  it("keeps admin closed without ADMIN_PASSWORD except in next dev", async () => {
    expect(await isAdmin(basic("x", ""), { NODE_ENV: "production" })).toBe(false);
    expect(await isAdmin(null, { NODE_ENV: "development" })).toBe(true);
    expect(await isAdmin(basic("x", "s3"), { ADMIN_PASSWORD: "s3", NODE_ENV: "production" })).toBe(true);
    expect(await isAdmin(basic("x", "no"), { ADMIN_PASSWORD: "s3", NODE_ENV: "development" })).toBe(false);
  });
});

describe("admin server actions", () => {
  const files = ["src/app/admin/actions.ts", "src/app/admin/sales/actions.ts", "src/app/admin/orders/actions.ts", "src/app/admin/stock/actions.ts"];
  it.each(files)("%s checks the password at the top of every exported action", (file) => {
    const src = readFileSync(path.resolve(__dirname, "../../..", file), "utf8");
    const bodies = [...src.matchAll(/export async function (\w+)\([^)]*\)[^{]*\{\n([^\n]*)/g)];
    expect(bodies.length).toBeGreaterThan(0);
    for (const [, name, first] of bodies) expect(`${name}: ${first.trim()}`).toBe(`${name}: await requireAdmin();`);
  });
});
