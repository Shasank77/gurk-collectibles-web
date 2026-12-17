/** Sell-down targets from the rulebook goals tracker (section 10). Sales incl. GST, AUD. */
export const SELL_DOWN_PLAN: { month: string; target: number }[] = [
  { month: "2026-12", target: 4500 },
  { month: "2027-01", target: 4000 },
  { month: "2027-02", target: 3500 },
  { month: "2027-03", target: 3000 },
  { month: "2027-04", target: 2500 },
  { month: "2027-05", target: 2000 },
];

/** Rule L4: items to list each day (2, to match the daily picks). */
export const DAILY_LISTING_COUNT = 2;

/** Rule S5: cards under this go in lots and bundles, never one by one. */
export const LOT_THRESHOLD = 20;

/** Rule S2: coins fully sold by this date. */
export const COIN_EXIT_DEADLINE = "2027-02-28";
