// RetailCRM webhook → Telegram notification when order total > TG_THRESHOLD
// Configure in RetailCRM: Settings → Integration → Webhooks
//   URL: https://<your-vercel-app>.vercel.app/api/webhook
//   Event: order.create  (and optionally order.update)

export const runtime = "nodejs";

export async function POST(req: Request) {
  const threshold = Number(process.env.TG_THRESHOLD || 50000);
  const token = process.env.TG_TOKEN!;
  const chatId = process.env.TG_CHAT_ID!;

  let body: any = {};
  try { body = await req.json(); } catch { /* RetailCRM may send form-encoded */ }

  // RetailCRM sends payload either as JSON or as form field "data"
  const order = body?.order || body?.data?.order || body?.data || body;
  const total = Number(order?.totalSumm ?? order?.total_summ ?? 0);
  const event = body?.event || "order.create";

  if (total > threshold) {
    const text =
      `🔔 Новый крупный заказ\n` +
      `№ ${order.number ?? order.id ?? "?"}\n` +
      `Сумма: ${total.toLocaleString("ru-RU")} ₸\n` +
      `Клиент: ${order.firstName ?? ""} ${order.lastName ?? ""}\n` +
      `Статус: ${order.status ?? "—"}\n` +
      `Событие: ${event}`;
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text }),
    });
  }

  return Response.json({ ok: true, notified: total > threshold, total });
}

export async function GET() {
  return Response.json({ ok: true, hint: "POST RetailCRM webhook here" });
}
