import { describe, expect, it } from "vitest";
import { sized, snapWidth } from "../images";

const id = "1AbCdEfGhIjKlMnOpQrStUvWxYz012345";

describe("sized", () => {
  it("routes Drive photos through /img at a set width", () => {
    expect(sized(`https://lh3.googleusercontent.com/d/${id}`, 400)).toBe(`/img/${id}?w=400`);
    expect(sized(`https://lh3.googleusercontent.com/d/${id}=w2000`, 800)).toBe(`/img/${id}?w=800`);
    expect(sized(`https://lh3.googleusercontent.com/d/${id}`, 1200, true)).toMatch(new RegExp(`^https://.+/img/${id}\\?w=1200$`));
  });
  it("leaves other images alone", () => {
    expect(sized("https://images.pokemontcg.io/sv3/223_hires.png", 400)).toBe("https://images.pokemontcg.io/sv3/223_hires.png");
    expect(sized("https://lh3.googleusercontent.com/d/short", 400)).toBe("https://lh3.googleusercontent.com/d/short");
  });
});

describe("snapWidth", () => {
  it("snaps up to an allowed width", () => {
    expect(snapWidth(1)).toBe(200);
    expect(snapWidth(401)).toBe(800);
    expect(snapWidth(9999)).toBe(1600);
  });
});
