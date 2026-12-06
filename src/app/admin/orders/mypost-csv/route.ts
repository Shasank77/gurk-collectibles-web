import { listOrders } from "@/lib/adminOrders";
import { mypostCsv, parseSender } from "@/lib/orderLabels";

export const dynamic = "force-dynamic";

/** MyPost Business import file for every parcel order not yet shipped (/admin is password protected). */
export async function GET() {
  const sender = parseSender(process.env.SENDER_ADDRESS);
  if (!sender) {
    return new Response("Set SENDER_ADDRESS in Cloudflare first: Name | Street | Suburb | State | Postcode | Phone | Email", { status: 400 });
  }
  const orders = (await listOrders()).filter((o) => !o.shipped);
  return new Response(mypostCsv(orders, sender), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="mypost-orders-${new Date().toISOString().slice(0, 10)}.csv"`,
      "cache-control": "no-store",
    },
  });
}
