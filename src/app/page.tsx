"use client";

import { useState } from "react";
import { useExpenses } from "@/hooks/useExpenses";
import { Navbar } from "@/components/Navbar";
import { StatsCards } from "@/components/StatsCards";
import { CategoryPieChart, CategoryLegend, SpendingBarChart } from "@/components/Charts";
import { ExpenseForm } from "@/components/ExpenseForm";
import { Modal } from "@/components/ui/Modal";
import { CategoryBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ExportDrawer } from "@/components/ExportDrawer";
import { formatCurrency, formatDate } from "@/lib/utils";
import { Plus, Download, ArrowRight } from "lucide-react";
import Link from "next/link";
import { Expense } from "@/lib/types";

export default function DashboardPage() {
  const { expenses, mounted, stats, addExpense } = useExpenses();
  const [showAddModal, setShowAddModal] = useState(false);
  const [showExportDrawer, setShowExportDrawer] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");

  function handleAdd(data: Omit<Expense, "id" | "createdAt">) {
    addExpense(data);
    setShowAddModal(false);
    setSuccessMsg("Expense added successfully!");
    setTimeout(() => setSuccessMsg(""), 3000);
  }

  const recentExpenses = expenses.slice(0, 5);

  if (!mounted) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-slate-400">
          <div className="w-8 h-8 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm">Loading your expenses…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <Navbar onAddExpense={() => setShowAddModal(true)} />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
            <p className="text-slate-500 text-sm mt-0.5">Your financial overview at a glance</p>
          </div>
          <div className="flex gap-2">
            {expenses.length > 0 && (
              <Button variant="secondary" onClick={() => setShowExportDrawer(true)}>
                <Download size={14} />
                Export Data
              </Button>
            )}
            <Button onClick={() => setShowAddModal(true)}>
              <Plus size={14} />
              Add Expense
            </Button>
          </div>
        </div>

        {/* Success toast */}
        {successMsg && (
          <div className="mb-4 flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-lg px-4 py-3 text-sm font-medium">
            ✓ {successMsg}
          </div>
        )}

        {/* Stats */}
        <StatsCards stats={stats} />

        {/* Empty state */}
        {expenses.length === 0 && (
          <div className="mt-16 flex flex-col items-center text-center">
            <div className="text-6xl mb-4">💸</div>
            <h2 className="text-xl font-semibold text-slate-800 mb-2">
              No expenses yet
            </h2>
            <p className="text-slate-500 text-sm mb-6 max-w-xs">
              Start tracking your spending by adding your first expense.
            </p>
            <Button onClick={() => setShowAddModal(true)}>
              <Plus size={14} />
              Add your first expense
            </Button>
          </div>
        )}

        {/* Charts + Recent */}
        {expenses.length > 0 && (
          <div className="mt-8 grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Spending over time */}
            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
              <h2 className="font-semibold text-slate-800 mb-4">Spending — Last 30 Days</h2>
              <SpendingBarChart expenses={expenses} />
            </div>

            {/* Category breakdown */}
            <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
              <h2 className="font-semibold text-slate-800 mb-2">By Category</h2>
              <CategoryPieChart byCategory={stats.byCategory} />
              <CategoryLegend byCategory={stats.byCategory} />
            </div>

            {/* Recent expenses */}
            <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-semibold text-slate-800">Recent Expenses</h2>
                <Link
                  href="/expenses"
                  className="text-sm text-indigo-600 hover:text-indigo-700 font-medium flex items-center gap-1"
                >
                  View all
                  <ArrowRight size={13} />
                </Link>
              </div>
              <div className="divide-y divide-slate-100">
                {recentExpenses.map((e) => (
                  <div key={e.id} className="flex items-center gap-4 py-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-800 truncate">
                        {e.description}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5">{formatDate(e.date)}</p>
                    </div>
                    <CategoryBadge category={e.category} size="sm" />
                    <span className="text-sm font-semibold text-slate-900 tabular-nums">
                      {formatCurrency(e.amount)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>

      <Modal open={showAddModal} onClose={() => setShowAddModal(false)} title="Add Expense">
        <ExpenseForm
          onSubmit={handleAdd}
          onCancel={() => setShowAddModal(false)}
        />
      </Modal>

      <ExportDrawer
        open={showExportDrawer}
        onClose={() => setShowExportDrawer(false)}
        expenses={expenses}
      />
    </div>
  );
}
