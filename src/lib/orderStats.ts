/** Numbers from recent website orders (Stripe): average order, free-shipping rate, repeat buyers (ideas 32 and 43). */
import type { Order } from "@/lib/orderLabels";

const real = (o: Order) => !o.test && !(o.refunded > 0 && o.refunded >= o.total - 0.005);

export function orderStats(orders: Order[]) {
  const live = orders.filter(real);
  const n = live.length;
  const total = live.reduce((a, o) => a + o.total, 0);
  const free = live.filter((o) => o.shippingPaid === 0).length;
  const byEmail = new Map<string, Order[]>();
  for (const o of live) {
    const e = o.email.trim().toLowerCase();
    if (e) byEmail.set(e, [...(byEmail.get(e) ?? []), o]);
  }
  const repeat = [...byEmail.values()]
    .filter((os) => os.length > 1)
    .map((os) => ({ name: os[0].name || os[0].email, email: os[0].email, orders: os.length, spent: Math.round(os.reduce((a, o) => a + o.total, 0) * 100) / 100 }))
    .sort((a, b) => b.orders - a.orders || b.spent - a.spent);
  return { orders: n, average: n ? Math.round((total / n) * 100) / 100 : 0, freeShippingShare: n ? free / n : 0, repeat };
}
