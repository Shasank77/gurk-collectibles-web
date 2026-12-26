/**
 * "Order today, arrives about ..." on product pages. Same numbers as the product JSON-LD
 * (dispatch within 2 business days, Australia Post 2 to 10 business days, as on /shipping), worked out in Sydney time.
 */

const HANDLING_DAYS = 2;
const TRANSIT_MIN = 2;
const TRANSIT_MAX = 10;
/** Last order date for Christmas delivery (matches the site banner). Month is 1-based. */
export const CHRISTMAS_CUTOFF = { month: 12, day: 18 };

/** National public holidays when Australia Post doesn't deliver (MM-DD; Easter is not needed for the gift season). */
const HOLIDAYS = new Set(["01-01", "01-26", "04-25", "12-25", "12-26"]);

/**
 * The weekday holiday NSW adds when one of these falls on a weekend: New Year's Day and Australia Day move to Monday;
 * Christmas and Boxing Day take the Monday and Tuesday after (Boxing Day 2026 is a Saturday, so Monday 28 December).
 */
function isMovedHoliday(date: Date): boolean {
  const wasHoliday = (daysAgo: number, days: string[], weekday: number) => {
    const d = new Date(date);
    d.setUTCDate(d.getUTCDate() - daysAgo);
    return d.getUTCDay() === weekday && days.includes(`${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`);
  };
  const [SUN, SAT] = [0, 6];
  return (
    wasHoliday(1, ["01-01", "01-26"], SUN) ||
    wasHoliday(2, ["01-01", "01-26", "12-25", "12-26"], SAT) ||
    wasHoliday(2, ["12-25", "12-26"], SUN)
  );
}

type Ymd = { y: number; m: number; d: number };

/** Today's date in Sydney. */
export function sydneyToday(now: Date): Ymd {
  const parts = new Intl.DateTimeFormat("en-AU", { timeZone: "Australia/Sydney", year: "numeric", month: "numeric", day: "numeric" })
    .formatToParts(now)
    .reduce<Record<string, number>>((acc, p) => (p.type === "literal" ? acc : { ...acc, [p.type]: Number(p.value) }), {});
  return { y: parts.year, m: parts.month, d: parts.day };
}

const asDate = ({ y, m, d }: Ymd) => new Date(Date.UTC(y, m - 1, d));
const pad = (n: number) => String(n).padStart(2, "0");

function isBusinessDay(date: Date): boolean {
  const dow = date.getUTCDay();
  return dow !== 0 && dow !== 6 && !HOLIDAYS.has(`${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`) && !isMovedHoliday(date);
}

export function addBusinessDays(from: Date, days: number): Date {
  const date = new Date(from);
  let left = days;
  while (left > 0) {
    date.setUTCDate(date.getUTCDate() + 1);
    if (isBusinessDay(date)) left--;
  }
  return date;
}

const fmt = (date: Date) =>
  new Intl.DateTimeFormat("en-AU", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" }).format(date);

export type DeliveryEstimate = {
  /** e.g. "Tue, 8 Dec – Tue, 22 Dec" */
  arrives: string;
  /** Whole days left to order for Christmas delivery, or null outside 1–18 December. */
  christmasDaysLeft: number | null;
};

export function deliveryEstimate(now: Date): DeliveryEstimate {
  const today = sydneyToday(now);
  const shipBy = addBusinessDays(asDate(today), HANDLING_DAYS);
  const earliest = addBusinessDays(asDate(today), TRANSIT_MIN);
  const latest = addBusinessDays(shipBy, TRANSIT_MAX);
  const cutoff = asDate({ y: today.y, m: CHRISTMAS_CUTOFF.month, d: CHRISTMAS_CUTOFF.day });
  const daysLeft = Math.round((cutoff.getTime() - asDate(today).getTime()) / 86_400_000);
  return {
    arrives: `${fmt(earliest)} – ${fmt(latest)}`,
    christmasDaysLeft: today.m === 12 && daysLeft >= 0 ? daysLeft : null,
  };
}

/** November and December up to Christmas Day, when the site talks about Christmas gifts. */
export function isChristmasSeason(now: Date): boolean {
  const { m, d } = sydneyToday(now);
  return m === 11 || (m === 12 && d <= 25);
}

/** Short line for the product page. */
export function christmasLine(daysLeft: number): string {
  if (daysLeft === 0) return "Last day to order for Christmas delivery.";
  return `${daysLeft} day${daysLeft === 1 ? "" : "s"} left to order for Christmas delivery (order by 18 December).`;
}

/**
 * The Christmas part of the top banner, by Sydney date. Honest once the cut-off has passed, so nobody buys a
 * present on the 20th expecting it under the tree; nothing after Christmas Eve or before November.
 */
export function christmasBanner(now: Date): string | null {
  const { m, d } = sydneyToday(now);
  if (m === 11 || (m === 12 && d <= CHRISTMAS_CUTOFF.day)) return "Christmas: order by 18 December for delivery before Christmas.";
  if (m === 12 && d <= 24) return "Heads up: orders placed now may not arrive before Christmas. We still post within 2 business days.";
  return null;
}

/** The everyday second half of the top banner, outside the gift season. */
export const EVERGREEN_BANNER = `Posted within ${HANDLING_DAYS} business days from Grafton, NSW`;

/**
 * What follows "Free shipping over $X" in the top banner. The ANNOUNCEMENT variable in Cloudflare wins when set:
 * "off" (or "none") hides it, any other text is shown as written, so a sale or holiday note needs no code change.
 * Unset, it follows the calendar: the Christmas lines up to Christmas Eve, then the evergreen line.
 */
export function announcement(now: Date, env: Record<string, string | undefined> = process.env): string | null {
  const custom = env.ANNOUNCEMENT?.trim();
  if (custom) return /^(off|none)$/i.test(custom) ? null : custom;
  return christmasBanner(now) ?? EVERGREEN_BANNER;
}
