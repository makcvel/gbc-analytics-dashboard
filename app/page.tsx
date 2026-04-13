"use client";
import { useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from "recharts";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

type Order = {
  id: number; number: string; created_at: string;
  status: string; total_summ: number; customer_name: string;
};

export default function Page() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.from("orders").select("*").order("created_at", { ascending: true })
      .then(({ data, error }) => {
        if (error) console.error(error);
        setOrders((data as Order[]) || []);
        setLoading(false);
      });
  }, []);

  // group by date (YYYY-MM-DD)
  const byDay: Record<string, { date: string; count: number; sum: number }> = {};
  for (const o of orders) {
    const d = (o.created_at || "").slice(0, 10);
    if (!d) continue;
    byDay[d] ??= { date: d, count: 0, sum: 0 };
    byDay[d].count += 1;
    byDay[d].sum += Number(o.total_summ) || 0;
  }
  const chart = Object.values(byDay).sort((a, b) => a.date.localeCompare(b.date));

  const total = orders.length;
  const sum = orders.reduce((s, o) => s + (Number(o.total_summ) || 0), 0);
  const avg = total ? Math.round(sum / total) : 0;

  const card: React.CSSProperties = {
    background: "#141a36", border: "1px solid #232a4d",
    borderRadius: 12, padding: 20, flex: 1,
  };

  return (
    <main style={{ maxWidth: 1100, margin: "0 auto", padding: 32 }}>
      <h1 style={{ marginTop: 0 }}>📊 GBC Orders Dashboard</h1>
      <p style={{ opacity: 0.7 }}>Данные из RetailCRM → Supabase</p>

      {loading ? <p>Загрузка…</p> : (
        <>
          <div style={{ display: "flex", gap: 16, margin: "24px 0" }}>
            <div style={card}><div style={{ opacity: 0.6 }}>Всего заказов</div>
              <div style={{ fontSize: 32, fontWeight: 700 }}>{total}</div></div>
            <div style={card}><div style={{ opacity: 0.6 }}>Сумма, ₸</div>
              <div style={{ fontSize: 32, fontWeight: 700 }}>{sum.toLocaleString("ru-RU")}</div></div>
            <div style={card}><div style={{ opacity: 0.6 }}>Средний чек, ₸</div>
              <div style={{ fontSize: 32, fontWeight: 700 }}>{avg.toLocaleString("ru-RU")}</div></div>
          </div>

          <div style={{ ...card, height: 360 }}>
            <h3 style={{ marginTop: 0 }}>Заказы по дням</h3>
            <ResponsiveContainer width="100%" height="85%">
              <BarChart data={chart}>
                <CartesianGrid stroke="#232a4d" />
                <XAxis dataKey="date" stroke="#8a93b8" />
                <YAxis stroke="#8a93b8" allowDecimals={false} />
                <Tooltip contentStyle={{ background: "#141a36", border: "1px solid #232a4d" }} />
                <Bar dataKey="count" fill="#6aa9ff" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <h3 style={{ marginTop: 32 }}>Последние 10 заказов</h3>
          <div style={card}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead><tr style={{ textAlign: "left", opacity: 0.6 }}>
                <th>№</th><th>Дата</th><th>Клиент</th><th>Статус</th><th>Сумма, ₸</th>
              </tr></thead>
              <tbody>
                {orders.slice(-10).reverse().map(o => (
                  <tr key={o.id} style={{ borderTop: "1px solid #232a4d" }}>
                    <td>{o.number}</td>
                    <td>{(o.created_at || "").slice(0, 10)}</td>
                    <td>{o.customer_name}</td>
                    <td>{o.status}</td>
                    <td>{Number(o.total_summ).toLocaleString("ru-RU")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </main>
  );
}
