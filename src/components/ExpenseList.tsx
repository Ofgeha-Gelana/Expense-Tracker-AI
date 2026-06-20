"use client";

import { useState } from "react";
import { Expense, Category, CATEGORIES } from "@/lib/types";
import { formatCurrency, formatDate } from "@/lib/utils";
import { useFilteredExpenses, ExpenseFilters } from "@/hooks/useExpenses";
import { CategoryBadge } from "./ui/Badge";
import { Button } from "./ui/Button";
import { Input } from "./ui/Input";
import { Select } from "./ui/Select";
import { Modal } from "./ui/Modal";
import { ExpenseForm } from "./ExpenseForm";
import { Pencil, Trash2, Search, SlidersHorizontal, X } from "lucide-react";

interface ExpenseListProps {
  expenses: Expense[];
  onUpdate: (id: string, data: Partial<Omit<Expense, "id" | "createdAt">>) => void;
  onDelete: (id: string) => void;
}

const defaultFilters: ExpenseFilters = {
  search: "",
  category: "All",
  dateFrom: "",
  dateTo: "",
};

const categoryOptions = [
  { value: "All", label: "All Categories" },
  ...CATEGORIES.map((c) => ({ value: c, label: c })),
];

export function ExpenseList({ expenses, onUpdate, onDelete }: ExpenseListProps) {
  const [filters, setFilters] = useState<ExpenseFilters>(defaultFilters);
  const [showFilters, setShowFilters] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const filtered = useFilteredExpenses(expenses, filters);
  const PER_PAGE = 15;
  const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const paginated = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  function setFilter<K extends keyof ExpenseFilters>(key: K, val: ExpenseFilters[K]) {
    setFilters((f) => ({ ...f, [key]: val }));
    setPage(1);
  }

  const hasActiveFilters =
    filters.search || filters.category !== "All" || filters.dateFrom || filters.dateTo;

  function clearFilters() {
    setFilters(defaultFilters);
    setPage(1);
  }

  function handleEdit(data: Omit<Expense, "id" | "createdAt">) {
    if (editingExpense) {
      onUpdate(editingExpense.id, data);
      setEditingExpense(null);
    }
  }

  function confirmDelete() {
    if (deletingId) {
      onDelete(deletingId);
      setDeletingId(null);
    }
  }

  return (
    <>
      {/* Controls */}
      <div className="flex flex-col gap-3 mb-4">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              placeholder="Search expenses..."
              value={filters.search}
              onChange={(e) => setFilter("search", e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            />
          </div>
          <Button
            variant="secondary"
            size="md"
            onClick={() => setShowFilters((s) => !s)}
            className={showFilters ? "bg-indigo-50 border-indigo-200 text-indigo-700" : ""}
          >
            <SlidersHorizontal size={15} />
            Filters
            {hasActiveFilters && (
              <span className="ml-1 flex h-4 w-4 items-center justify-center rounded-full bg-indigo-600 text-white text-[10px] font-bold">
                !
              </span>
            )}
          </Button>
          {hasActiveFilters && (
            <Button variant="ghost" size="md" onClick={clearFilters}>
              <X size={14} />
              Clear
            </Button>
          )}
        </div>

        {showFilters && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-slate-50 rounded-xl border border-slate-200">
            <Select
              id="filter-category"
              label="Category"
              value={filters.category}
              onChange={(e) => setFilter("category", e.target.value as Category | "All")}
              options={categoryOptions}
            />
            <Input
              id="filter-from"
              label="From Date"
              type="date"
              value={filters.dateFrom}
              onChange={(e) => setFilter("dateFrom", e.target.value)}
            />
            <Input
              id="filter-to"
              label="To Date"
              type="date"
              value={filters.dateTo}
              onChange={(e) => setFilter("dateTo", e.target.value)}
            />
          </div>
        )}
      </div>

      {/* Results count */}
      <div className="flex items-center justify-between mb-3">
        <p className="text-sm text-slate-500">
          {filtered.length} expense{filtered.length !== 1 ? "s" : ""}
          {hasActiveFilters && " (filtered)"}
        </p>
        {totalPages > 1 && (
          <p className="text-sm text-slate-500">
            Page {page} of {totalPages}
          </p>
        )}
      </div>

      {/* List */}
      {paginated.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-slate-400">
          <span className="text-4xl mb-3">🔍</span>
          <p className="font-medium text-slate-500">No expenses found</p>
          <p className="text-sm mt-1">
            {hasActiveFilters ? "Try adjusting your filters" : "Add your first expense above"}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {paginated.map((expense) => (
            <div
              key={expense.id}
              className="flex items-center gap-4 py-3.5 px-1 group hover:bg-slate-50 rounded-lg -mx-1 px-2 transition-colors"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-medium text-slate-800 truncate max-w-xs">
                    {expense.description}
                  </span>
                  <CategoryBadge category={expense.category} size="sm" />
                </div>
                <p className="text-xs text-slate-400 mt-0.5">{formatDate(expense.date)}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-semibold text-slate-900 tabular-nums">
                  {formatCurrency(expense.amount)}
                </span>
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => setEditingExpense(expense)}
                    className="p-1.5 rounded-md text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                    title="Edit"
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    onClick={() => setDeletingId(expense.id)}
                    className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                    title="Delete"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex justify-center gap-2 mt-6">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
          >
            Previous
          </Button>
          {Array.from({ length: totalPages }, (_, i) => i + 1)
            .filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1)
            .map((p, idx, arr) => (
              <>
                {idx > 0 && arr[idx - 1] !== p - 1 && (
                  <span key={`ellipsis-${p}`} className="self-center text-slate-400 text-sm">
                    …
                  </span>
                )}
                <Button
                  key={p}
                  variant={p === page ? "primary" : "secondary"}
                  size="sm"
                  onClick={() => setPage(p)}
                >
                  {p}
                </Button>
              </>
            ))}
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
          >
            Next
          </Button>
        </div>
      )}

      {/* Edit Modal */}
      <Modal
        open={!!editingExpense}
        onClose={() => setEditingExpense(null)}
        title="Edit Expense"
      >
        {editingExpense && (
          <ExpenseForm
            initial={editingExpense}
            onSubmit={handleEdit}
            onCancel={() => setEditingExpense(null)}
            submitLabel="Save Changes"
          />
        )}
      </Modal>

      {/* Delete Confirm Modal */}
      <Modal
        open={!!deletingId}
        onClose={() => setDeletingId(null)}
        title="Delete Expense"
        className="max-w-sm"
      >
        <p className="text-slate-600 mb-6">
          Are you sure you want to delete this expense? This action cannot be undone.
        </p>
        <div className="flex gap-3">
          <Button variant="danger" className="flex-1" onClick={confirmDelete}>
            Delete
          </Button>
          <Button variant="secondary" onClick={() => setDeletingId(null)}>
            Cancel
          </Button>
        </div>
      </Modal>
    </>
  );
}
