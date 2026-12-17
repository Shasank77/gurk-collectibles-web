import { describe, expect, it } from "vitest";
import { jsonLd } from "@/lib/jsonLd";

describe("jsonLd", () => {
  it("can't close the script tag early", () => {
    const out = jsonLd({ name: "Pikachu </script><script>alert(1)</script>" });
    expect(out).not.toContain("</script>");
    expect(JSON.parse(out)).toEqual({ name: "Pikachu </script><script>alert(1)</script>" });
  });
});
