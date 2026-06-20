"use client";

import { useState } from "react";
import { useExpenses } from "@/hooks/useExpenses";
import { Navbar } from "@/components/Navbar";
import { ExpenseList } from "@/components/ExpenseList";
import { ExpenseForm } from "@/components/ExpenseForm";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { exportToCSV } from "@/lib/storage";
import { Expense } from "@/lib/types";
import { Plus, Download } from "lucide-react";

export default function ExpensesPage() {
  const { expenses, mounted, addExpense, updateExpense, deleteExpense } = useExpenses();
  const [showAddModal, setShowAddModal] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");

  function handleAdd(data: Omit<Expense, "id" | "createdAt">) {
    addExpense(data);
    setShowAddModal(false);
    setSuccessMsg("Expense added!");
    setTimeout(() => setSuccessMsg(""), 3000);
  }

  if (!mounted) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <Navbar onAddExpense={() => setShowAddModal(true)} />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">All Expenses</h1>
            <p className="text-slate-500 text-sm mt-0.5">
              {expenses.length} expense{expenses.length !== 1 ? "s" : ""} recorded
            </p>
          </div>
          <div className="flex gap-2">
            {expenses.length > 0 && (
              <Button variant="secondary" onClick={() => exportToCSV(expenses)}>
                <Download size={14} />
                Export CSV
              </Button>
            )}
            <Button onClick={() => setShowAddModal(true)}>
              <Plus size={14} />
              Add Expense
            </Button>
          </div>
        </div>

        {successMsg && (
          <div className="mb-4 flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-lg px-4 py-3 text-sm font-medium">
            ✓ {successMsg}
          </div>
        )}

        <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
          <ExpenseList
            expenses={expenses}
            onUpdate={updateExpense}
            onDelete={deleteExpense}
          />
        </div>
      </main>

      <Modal open={showAddModal} onClose={() => setShowAddModal(false)} title="Add Expense">
        <ExpenseForm
          onSubmit={handleAdd}
          onCancel={() => setShowAddModal(false)}
        />
      </Modal>
    </div>
  );
}
