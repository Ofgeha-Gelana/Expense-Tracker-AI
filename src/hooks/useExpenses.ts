"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { Expense, Category } from "@/lib/types";
import { loadExpenses, saveExpenses } from "@/lib/storage";
import { generateId, getTodayString } from "@/lib/utils";

export interface ExpenseFilters {
  search: string;
  category: Category | "All";
  dateFrom: string;
  dateTo: string;
}

export function useExpenses() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setExpenses(loadExpenses());
    setMounted(true);
  }, []);

  const persist = useCallback((updated: Expense[]) => {
    setExpenses(updated);
    saveExpenses(updated);
  }, []);

  const addExpense = useCallback(
    (data: Omit<Expense, "id" | "createdAt">) => {
      const newExpense: Expense = {
        ...data,
        id: generateId(),
        createdAt: new Date().toISOString(),
      };
      persist([newExpense, ...expenses]);
      return newExpense;
    },
    [expenses, persist]
  );

  const updateExpense = useCallback(
    (id: string, data: Partial<Omit<Expense, "id" | "createdAt">>) => {
      persist(expenses.map((e) => (e.id === id ? { ...e, ...data } : e)));
    },
    [expenses, persist]
  );

  const deleteExpense = useCallback(
    (id: string) => {
      persist(expenses.filter((e) => e.id !== id));
    },
    [expenses, persist]
  );

  const stats = useMemo(() => {
    const today = getTodayString();
    const thisMonth = today.slice(0, 7);
    const thisYear = today.slice(0, 4);

    const total = expenses.reduce((s, e) => s + e.amount, 0);
    const monthly = expenses
      .filter((e) => e.date.startsWith(thisMonth))
      .reduce((s, e) => s + e.amount, 0);
    const yearly = expenses
      .filter((e) => e.date.startsWith(thisYear))
      .reduce((s, e) => s + e.amount, 0);

    const byCategory: Record<string, number> = {};
    for (const e of expenses) {
      byCategory[e.category] = (byCategory[e.category] || 0) + e.amount;
    }

    const topCategory =
      Object.entries(byCategory).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "—";

    const monthlyByDay: Record<string, number> = {};
    for (const e of expenses.filter((e) => e.date.startsWith(thisMonth))) {
      monthlyByDay[e.date] = (monthlyByDay[e.date] || 0) + e.amount;
    }

    return {
      total,
      monthly,
      yearly,
      byCategory,
      topCategory,
      monthlyByDay,
      count: expenses.length,
    };
  }, [expenses]);

  return {
    expenses,
    mounted,
    stats,
    addExpense,
    updateExpense,
    deleteExpense,
  };
}

export function useFilteredExpenses(
  expenses: Expense[],
  filters: ExpenseFilters
) {
  return useMemo(() => {
    return expenses.filter((e) => {
      if (filters.search) {
        const q = filters.search.toLowerCase();
        if (
          !e.description.toLowerCase().includes(q) &&
          !e.category.toLowerCase().includes(q)
        )
          return false;
      }
      if (filters.category !== "All" && e.category !== filters.category)
        return false;
      if (filters.dateFrom && e.date < filters.dateFrom) return false;
      if (filters.dateTo && e.date > filters.dateTo) return false;
      return true;
    });
  }, [expenses, filters]);
}
