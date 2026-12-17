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

type Ymd = { y: number; m: number; d: number };

/** A break when no orders are posted, as first and last paused day (Sydney dates, UTC midnight). */
export type DispatchPause = { from: Date; to: Date };

/** Show the break in the banner from this many days before it starts. */
const PAUSE_NOTICE_DAYS = 14;

/**
 * Reads DISPATCH_PAUSE, e.g. "2026-12-24 to 2027-01-05": the first and last day nothing is posted. Orders still
 * come in; dispatch dates and the top banner move to the first business day after it. Unset, or past, does nothing.
 */
export function dispatchPause(value = process.env.DISPATCH_PAUSE): DispatchPause | null {
  const m = (value ?? "").match(/(\d{4})-(\d{2})-(\d{2})\D+(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const from = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  const to = new Date(Date.UTC(+m[4], +m[5] - 1, +m[6]));
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || to < from) return null;
  return { from, to };
}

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
  return dow !== 0 && dow !== 6 && !HOLIDAYS.has(`${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`);
}

export function addBusinessDays(from: Date, days: number, pause: DispatchPause | null = null): Date {
  const date = new Date(from);
  let left = days;
  while (left > 0) {
    date.setUTCDate(date.getUTCDate() + 1);
    if (isBusinessDay(date) && !(pause && date >= pause.from && date <= pause.to)) left--;
  }
  return date;
}

const inPause = (date: Date, pause: DispatchPause | null) => !!pause && date >= pause.from && date <= pause.to;

const fmt = (date: Date) =>
  new Intl.DateTimeFormat("en-AU", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" }).format(date);

export type DeliveryEstimate = {
  /** e.g. "Tue, 8 Dec – Tue, 22 Dec" */
  arrives: string;
  /** Whole days left to order for Christmas delivery, or null outside 1–18 December. */
  christmasDaysLeft: number | null;
};

export function deliveryEstimate(now: Date, pause: DispatchPause | null = dispatchPause()): DeliveryEstimate {
  const today = sydneyToday(now);
  const paused = inPause(asDate(today), pause);
  // During a break, count as if the order came in on its last day, so posting starts the business day after.
  const start = paused && pause ? pause.to : asDate(today);
  const shipBy = addBusinessDays(start, HANDLING_DAYS, pause);
  const earliest = addBusinessDays(start, TRANSIT_MIN);
  const latest = addBusinessDays(shipBy, TRANSIT_MAX);
  const cutoff = asDate({ y: today.y, m: CHRISTMAS_CUTOFF.month, d: CHRISTMAS_CUTOFF.day });
  const daysLeft = Math.round((cutoff.getTime() - asDate(today).getTime()) / 86_400_000);
  return {
    arrives: `${fmt(earliest)} – ${fmt(latest)}`,
    christmasDaysLeft: today.m === 12 && daysLeft >= 0 && !paused ? daysLeft : null,
  };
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
export function christmasBanner(now: Date, pause: DispatchPause | null = dispatchPause()): string | null {
  const today = sydneyToday(now);
  const { m, d } = today;
  const holiday = pauseBanner(asDate(today), pause);
  if (holiday?.now) return holiday.text;
  let christmas: string | null = null;
  if (m === 11 || (m === 12 && d <= CHRISTMAS_CUTOFF.day)) christmas = "Christmas: order by 18 December for delivery before Christmas.";
  else if (m === 12 && d <= 24) christmas = "Heads up: orders placed now may not arrive before Christmas. We still post within 2 business days.";
  return [christmas, holiday?.text].filter(Boolean).join(" · ") || null;
}

/** The dispatch break part of the banner: during the break, or in the two weeks before it. */
function pauseBanner(today: Date, pause: DispatchPause | null): { text: string; now: boolean } | null {
  if (!pause || today > pause.to) return null;
  const resumes = fmt(addBusinessDays(pause.to, 1));
  if (today >= pause.from) return { now: true, text: `We're on a short holiday break. Orders placed now are posted from ${resumes}.` };
  const noticeFrom = new Date(pause.from);
  noticeFrom.setUTCDate(noticeFrom.getUTCDate() - PAUSE_NOTICE_DAYS);
  if (today < noticeFrom) return null;
  return { now: false, text: `Holiday break ${fmt(pause.from)} to ${fmt(pause.to)}: orders then are posted from ${resumes}.` };
}
