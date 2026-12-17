import { describe, expect, it } from "vitest";
import { postageLine } from "../postage";

const prices = { letter: 3.5, tracked: 11, signature: 16 };

describe("postageLine", () => {
  it("shows the tier and price for the item on its own", () => {
    expect(postageLine(5, prices, 199)).toBe("Postage $3.50 (letter) on its own, free on orders over $199.");
    expect(postageLine(50, prices, 199)).toBe("Postage $11.00 (tracked parcel) on its own, free on orders over $199.");
    expect(postageLine(150, prices, 199)).toBe("Postage $16.00 (tracked, signature and insured) on its own, free on orders over $199.");
  });
  it("says free when the item alone qualifies", () => {
    expect(postageLine(199, prices, 199)).toBe("Free postage on this item.");
  });
  it("leaves out the free line when free postage is off", () => {
    expect(postageLine(50, prices, 0)).toBe("Postage $11.00 (tracked parcel) on its own.");
  });
});
