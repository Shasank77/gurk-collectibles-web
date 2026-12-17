/** Rule: website orders are dispatched within 2 business days (checkout says so). Days are Sydney days. */

/** NSW public holidays that fall on weekdays, so they aren't counted as business days. Add more as needed. */
export const NSW_HOLIDAYS = new Set([
  "2026-12-25", "2026-12-28", "2027-01-01", "2027-01-26", "2027-03-26", "2027-03-29", "2027-04-26", "2027-06-14",
  "2027-10-04", "2027-12-27", "2027-12-28",
]);

export const DISPATCH_DAYS = 2;

const sydneyDay = (ms: number) => new Date(ms).toLocaleDateString("en-CA", { timeZone: "Australia/Sydney" });

function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const isBusinessDay = (day: string) => {
  const w = new Date(`${day}T00:00:00Z`).getUTCDay();
  return w !== 0 && w !== 6 && !NSW_HOLIDAYS.has(day);
};

/** The last day to post an order paid at `createdMs`: 2 business days after the day it was paid. */
export function postBy(createdMs: number, days = DISPATCH_DAYS): string {
  let day = sydneyDay(createdMs);
  let left = days;
  while (left > 0) {
    day = addDays(day, 1);
    if (isBusinessDay(day)) left--;
  }
  return day;
}

/** "late" once today is past the post-by day, "due" on the day itself. */
export function postByState(createdMs: number, today: string): "late" | "due" | "ok" {
  const by = postBy(createdMs);
  return today > by ? "late" : today === by ? "due" : "ok";
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Wed 16 Dec" for a yyyy-mm-dd day. */
export function shortDay(day: string): string {
  const d = new Date(`${day}T00:00:00Z`);
  return `${WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}
