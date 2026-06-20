"use client";

import { formatCurrency } from "@/lib/utils";
import { TrendingUp, Calendar, DollarSign, Tag } from "lucide-react";

interface StatsCardsProps {
  stats: {
    total: number;
    monthly: number;
    yearly: number;
    topCategory: string;
    count: number;
  };
}

export function StatsCards({ stats }: StatsCardsProps) {
  const cards = [
    {
      label: "Total Spent",
      value: formatCurrency(stats.total),
      sub: `${stats.count} expenses`,
      icon: DollarSign,
      color: "text-indigo-600",
      bg: "bg-indigo-50",
    },
    {
      label: "This Month",
      value: formatCurrency(stats.monthly),
      sub: new Date().toLocaleString("default", { month: "long", year: "numeric" }),
      icon: Calendar,
      color: "text-emerald-600",
      bg: "bg-emerald-50",
    },
    {
      label: "This Year",
      value: formatCurrency(stats.yearly),
      sub: String(new Date().getFullYear()),
      icon: TrendingUp,
      color: "text-amber-600",
      bg: "bg-amber-50",
    },
    {
      label: "Top Category",
      value: stats.topCategory,
      sub: "most spent",
      icon: Tag,
      color: "text-purple-600",
      bg: "bg-purple-50",
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card) => (
        <div
          key={card.label}
          className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm hover:shadow-md transition-shadow"
        >
          <div className="flex items-start justify-between mb-3">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">
              {card.label}
            </p>
            <div className={`${card.bg} ${card.color} p-2 rounded-lg`}>
              <card.icon size={16} />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 mb-1 truncate">{card.value}</p>
          <p className="text-xs text-slate-400">{card.sub}</p>
        </div>
      ))}
    </div>
  );
}
