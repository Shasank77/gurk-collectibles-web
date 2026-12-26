import { describe, expect, it } from "vitest";
import { cardSrcSet, sitemapImages, sized, snapWidth, STOCK_IMAGE_HOSTS } from "../images";

const id = "1AbCdEfGhIjKlMnOpQrStUvWxYz012345";

describe("sized", () => {
  it("routes Drive photos through /img at a set width", () => {
    expect(sized(`https://lh3.googleusercontent.com/d/${id}`, 400)).toBe(`/img/${id}?w=400`);
    expect(sized(`https://lh3.googleusercontent.com/d/${id}=w2000`, 800)).toBe(`/img/${id}?w=800`);
    expect(sized(`https://lh3.googleusercontent.com/d/${id}`, 1200, true)).toMatch(new RegExp(`^https://.+/img/${id}\\?w=1200$`));
  });
  it("uses the small official scan for thumbnails", () => {
    expect(sized("https://images.pokemontcg.io/sv3/223_hires.png", 200)).toBe("https://images.pokemontcg.io/sv3/223.png");
    expect(sized("https://images.pokemontcg.io/sv3/223_hires.png", 400)).toBe("https://images.pokemontcg.io/sv3/223_hires.png");
    expect(sized("https://images.pokemontcg.io/swsh12tg/TG15.png", 800)).toBe("https://images.pokemontcg.io/swsh12tg/TG15_hires.png");
    expect(sized("https://tcgplayer-cdn.tcgplayer.com/product/624679_in_1000x1000.jpg", 200)).toBe("https://tcgplayer-cdn.tcgplayer.com/product/624679_200w.jpg");
    expect(sized("https://tcgplayer-cdn.tcgplayer.com/product/624679_in_1000x1000.jpg", 1200)).toBe("https://tcgplayer-cdn.tcgplayer.com/product/624679_in_1000x1000.jpg");
  });
  it("leaves other images alone", () => {
    expect(sized("https://images.scrydex.com/pokemon/me2pt5-276/large", 200)).toBe("https://images.scrydex.com/pokemon/me2pt5-276/large");
    expect(sized("https://lh3.googleusercontent.com/d/short", 400)).toBe("https://lh3.googleusercontent.com/d/short");
  });
  it("offers a srcset where the host has more than one size", () => {
    expect(cardSrcSet(`https://lh3.googleusercontent.com/d/${id}`)).toBe(`/img/${id}?w=400 400w, /img/${id}?w=800 800w`);
    expect(cardSrcSet("https://images.pokemontcg.io/sv3/223_hires.png")).toBe(
      "https://images.pokemontcg.io/sv3/223.png 245w, https://images.pokemontcg.io/sv3/223_hires.png 734w",
    );
    expect(cardSrcSet("https://images.scrydex.com/pokemon/me2pt5-276/large")).toBeUndefined();
  });
});

describe("snapWidth", () => {
  it("snaps up to an allowed width", () => {
    expect(snapWidth(1)).toBe(200);
    expect(snapWidth(401)).toBe(800);
    expect(snapWidth(9999)).toBe(1600);
  });
});

describe("sitemapImages", () => {
  it("gives absolute, page-sized URLs, at most 5, XML-safe", () => {
    const drive = `https://lh3.googleusercontent.com/d/${id}`;
    const out = sitemapImages([drive, "https://images.pokemontcg.io/sv1/1.png", "https://x.test/a?b=1&c=2", "a", "b", "c"]);
    expect(out).toHaveLength(5);
    expect(out[0]).toMatch(new RegExp(`^https?://.+/img/${id}\\?w=1200$`));
    expect(out[1]).toBe("https://images.pokemontcg.io/sv1/1_hires.png");
    expect(out[2]).toBe("https://x.test/a?b=1&amp;c=2");
  });
});

describe("STOCK_IMAGE_HOSTS", () => {
  it("covers the hosts sized() serves stock images from", () => {
    for (const u of ["https://images.pokemontcg.io/sv1/1.png", "https://tcgplayer-cdn.tcgplayer.com/product/576009_in_1000x1000.jpg"]) {
      expect(STOCK_IMAGE_HOSTS.some((h) => sized(u, 400).startsWith(`${h}/`))).toBe(true);
    }
  });
});
