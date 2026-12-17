/** An ABN as the 11 digits the ABN Lookup site expects, or null when it isn't 11 digits. */
export function abnDigits(abn: string | undefined | null): string | null {
  const digits = (abn ?? "").replace(/\D/g, "");
  return digits.length === 11 ? digits : null;
}

/** The ABN in the usual 2-3-3-3 spacing, e.g. "12 345 678 901". Leaves anything else as it was. */
export function formatAbn(abn: string): string {
  const d = abnDigits(abn);
  return d ? `${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5, 8)} ${d.slice(8)}` : abn;
}

/** The public ABN Lookup page for an ABN, so buyers can check the business is registered. */
export function abnLookupUrl(abn: string | undefined | null): string | null {
  const d = abnDigits(abn);
  return d ? `https://abr.business.gov.au/ABN/View?abn=${d}` : null;
}
