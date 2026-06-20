"use client";

import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
} from "recharts";
import { CATEGORY_COLORS, Category } from "@/lib/types";
import { formatCurrency, formatDateShort } from "@/lib/utils";
import { Expense } from "@/lib/types";

interface CategoryChartProps {
  byCategory: Record<string, number>;
}

export function CategoryPieChart({ byCategory }: CategoryChartProps) {
  const data = Object.entries(byCategory)
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([name, value]) => ({ name, value }));

  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-48 text-slate-400 text-sm">
        No data yet
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={220}>
      <PieChart>
        <Pie
          data={data}
          cx="50%"
          cy="50%"
          innerRadius={55}
          outerRadius={85}
          paddingAngle={3}
          dataKey="value"
        >
          {data.map((entry) => (
            <Cell
              key={entry.name}
              fill={CATEGORY_COLORS[entry.name as Category] ?? "#6b7280"}
            />
          ))}
        </Pie>
        <Tooltip
          formatter={(val: number) => formatCurrency(val)}
          contentStyle={{
            borderRadius: "10px",
            border: "1px solid #e2e8f0",
            fontSize: "13px",
          }}
        />
      </PieChart>
    </ResponsiveContainer>
  );
}

interface SpendingBarChartProps {
  expenses: Expense[];
}

export function SpendingBarChart({ expenses }: SpendingBarChartProps) {
  // Last 30 days grouped by date
  const today = new Date();
  const days: { date: string; label: string; amount: number }[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    days.push({ date: iso, label: formatDateShort(iso), amount: 0 });
  }

  for (const e of expenses) {
    const day = days.find((d) => d.date === e.date);
    if (day) day.amount += e.amount;
  }

  // Aggregate to weekly buckets for cleaner display
  const weeks: { label: string; amount: number }[] = [];
  for (let i = 0; i < 5; i++) {
    const chunk = days.slice(i * 6, i * 6 + 6);
    if (chunk.length === 0) continue;
    weeks.push({
      label: chunk[0].label,
      amount: parseFloat(chunk.reduce((s, d) => s + d.amount, 0).toFixed(2)),
    });
  }

  if (weeks.every((w) => w.amount === 0)) {
    return (
      <div className="flex items-center justify-center h-48 text-slate-400 text-sm">
        No data for the last 30 days
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={weeks} margin={{ top: 5, right: 5, left: 0, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
        <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
        <YAxis
          tick={{ fontSize: 12, fill: "#94a3b8" }}
          axisLine={false}
          tickLine={false}
          tickFormatter={(v) => `$${v}`}
          width={50}
        />
        <Tooltip
          formatter={(val: number) => formatCurrency(val)}
          contentStyle={{ borderRadius: "10px", border: "1px solid #e2e8f0", fontSize: "13px" }}
          cursor={{ fill: "#f8fafc" }}
        />
        <Bar dataKey="amount" name="Spent" fill="#6366f1" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

interface CategoryLegendProps {
  byCategory: Record<string, number>;
}

export function CategoryLegend({ byCategory }: CategoryLegendProps) {
  const total = Object.values(byCategory).reduce((s, v) => s + v, 0);
  const sorted = Object.entries(byCategory)
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1]);

  return (
    <div className="flex flex-col gap-2 mt-4">
      {sorted.map(([cat, amt]) => {
        const pct = total > 0 ? ((amt / total) * 100).toFixed(1) : "0";
        const color = CATEGORY_COLORS[cat as Category] ?? "#6b7280";
        return (
          <div key={cat} className="flex items-center gap-3">
            <div
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: color }}
            />
            <span className="text-sm text-slate-700 flex-1">{cat}</span>
            <span className="text-xs text-slate-400">{pct}%</span>
            <span className="text-sm font-medium text-slate-700 tabular-nums w-20 text-right">
              {formatCurrency(amt)}
            </span>
          </div>
        );
      })}
    </div>
  );
}
