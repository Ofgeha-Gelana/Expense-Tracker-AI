"use client";

import { useState, useMemo, useEffect, useCallback } from "react";
import {
  X,
  FileText,
  Braces,
  FileOutput,
  Download,
  Loader2,
  Check,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { CategoryBadge } from "@/components/ui/Badge";
import { Expense, Category, CATEGORIES, CATEGORY_ICONS } from "@/lib/types";
import { formatCurrency, formatDate } from "@/lib/utils";
import { exportExpenses, ExportFormat } from "@/lib/exportUtils";
import { cn } from "@/lib/utils";

interface ExportDrawerProps {
  open: boolean;
  onClose: () => void;
  expenses: Expense[];
}

const FORMAT_OPTIONS: {
  id: ExportFormat;
  label: string;
  ext: string;
  icon: React.ElementType;
  description: string;
}[] = [
  {
    id: "csv",
    label: "CSV",
    ext: ".csv",
    icon: FileText,
    description: "Open in Excel, Google Sheets, or any spreadsheet",
  },
  {
    id: "json",
    label: "JSON",
    ext: ".json",
    icon: Braces,
    description: "Structured data — great for apps and automation",
  },
  {
    id: "pdf",
    label: "PDF",
    ext: ".pdf",
    icon: FileOutput,
    description: "Print-ready report with totals and formatting",
  },
];

type ExportState = "idle" | "loading" | "done";

export function ExportDrawer({ open, onClose, expenses }: ExportDrawerProps) {
  const [format, setFormat] = useState<ExportFormat>("csv");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [selectedCats, setSelectedCats] = useState<Set<Category>>(
    new Set(CATEGORIES)
  );
  const [filename, setFilename] = useState("expenses");
  const [exportState, setExportState] = useState<ExportState>("idle");
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (open) {
      requestAnimationFrame(() => setVisible(true));
    } else {
      setVisible(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const toggleCat = useCallback((cat: Category) => {
    setSelectedCats((prev) => {
      const next = new Set(prev);
      next.has(cat) ? next.delete(cat) : next.add(cat);
      return next;
    });
  }, []);

  const toggleAll = useCallback(() => {
    setSelectedCats((prev) =>
      prev.size === CATEGORIES.length ? new Set() : new Set(CATEGORIES)
    );
  }, []);

  const filtered = useMemo(() => {
    return expenses.filter((e) => {
      if (dateFrom && e.date < dateFrom) return false;
      if (dateTo && e.date > dateTo) return false;
      if (!selectedCats.has(e.category)) return false;
      return true;
    });
  }, [expenses, dateFrom, dateTo, selectedCats]);

  const totalAmount = useMemo(
    () => filtered.reduce((s, e) => s + e.amount, 0),
    [filtered]
  );

  const previewRows = filtered.slice(0, 6);
  const allCatsSelected = selectedCats.size === CATEGORIES.length;

  async function handleExport() {
    if (filtered.length === 0 || exportState !== "idle") return;
    setExportState("loading");
    await new Promise((r) => setTimeout(r, 700));
    exportExpenses(filtered, format, filename);
    setExportState("done");
    setTimeout(() => setExportState("idle"), 2500);
  }

  if (!open && !visible) return null;

  return (
    <div className="fixed inset-0 z-50 flex">
      {/* Backdrop */}
      <div
        className={cn(
          "absolute inset-0 bg-black/50 backdrop-blur-sm transition-opacity duration-300",
          visible ? "opacity-100" : "opacity-0"
        )}
        onClick={onClose}
      />

      {/* Drawer */}
      <div
        className={cn(
          "relative ml-auto flex h-full w-full max-w-2xl flex-col shadow-2xl transition-transform duration-300 ease-out",
          visible ? "translate-x-0" : "translate-x-full"
        )}
      >
        {/* Two-panel layout */}
        <div className="flex h-full">

          {/* ── Left: dark controls panel ── */}
          <div className="flex w-64 shrink-0 flex-col gap-6 overflow-y-auto bg-slate-900 px-5 py-6 text-slate-100">

            {/* Header */}
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-500">
                Export Data
              </p>
              <h2 className="mt-1 text-lg font-semibold text-white">
                Configure export
              </h2>
            </div>

            {/* Format */}
            <section>
              <p className="mb-2.5 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
                Format
              </p>
              <div className="flex flex-col gap-1.5">
                {FORMAT_OPTIONS.map(({ id, label, ext, icon: Icon, description }) => (
                  <button
                    key={id}
                    onClick={() => setFormat(id)}
                    className={cn(
                      "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-all",
                      format === id
                        ? "bg-indigo-500/20 ring-1 ring-indigo-500/50"
                        : "hover:bg-white/5"
                    )}
                  >
                    <div
                      className={cn(
                        "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors",
                        format === id ? "bg-indigo-500 text-white" : "bg-white/10 text-slate-400"
                      )}
                    >
                      <Icon size={14} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={cn(
                            "text-sm font-semibold",
                            format === id ? "text-indigo-300" : "text-slate-200"
                          )}
                        >
                          {label}
                        </span>
                        <span className="text-[10px] text-slate-600">{ext}</span>
                      </div>
                      <p className="mt-0.5 text-[11px] leading-snug text-slate-500 line-clamp-2">
                        {description}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </section>

            {/* Date Range */}
            <section>
              <p className="mb-2.5 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
                Date Range
              </p>
              <div className="flex flex-col gap-2">
                {[
                  { label: "From", value: dateFrom, set: setDateFrom },
                  { label: "To", value: dateTo, set: setDateTo },
                ].map(({ label, value, set }) => (
                  <div key={label}>
                    <label className="mb-1 block text-[11px] text-slate-500">{label}</label>
                    <input
                      type="date"
                      value={value}
                      onChange={(e) => set(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500/50 [color-scheme:dark]"
                    />
                  </div>
                ))}
                {(dateFrom || dateTo) && (
                  <button
                    onClick={() => { setDateFrom(""); setDateTo(""); }}
                    className="text-left text-[11px] text-slate-600 hover:text-slate-400 transition-colors"
                  >
                    Clear range
                  </button>
                )}
              </div>
            </section>

            {/* Categories */}
            <section>
              <div className="mb-2.5 flex items-center justify-between">
                <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-500">
                  Categories
                </p>
                <button
                  onClick={toggleAll}
                  className="text-[10px] font-medium text-indigo-400 hover:text-indigo-300 transition-colors"
                >
                  {allCatsSelected ? "Clear all" : "Select all"}
                </button>
              </div>
              <div className="flex flex-col gap-0.5">
                {CATEGORIES.map((cat) => {
                  const checked = selectedCats.has(cat);
                  return (
                    <label
                      key={cat}
                      className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 transition-colors hover:bg-white/5"
                    >
                      <div
                        className={cn(
                          "flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-all",
                          checked
                            ? "border-indigo-500 bg-indigo-500"
                            : "border-slate-600 bg-transparent"
                        )}
                      >
                        {checked && <Check size={10} className="text-white" strokeWidth={3} />}
                      </div>
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={checked}
                        onChange={() => toggleCat(cat)}
                      />
                      <span className="text-xs text-slate-300">
                        {CATEGORY_ICONS[cat]}{" "}
                        <span className="ml-0.5">{cat}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </section>
          </div>

          {/* ── Right: light preview panel ── */}
          <div className="flex flex-1 flex-col overflow-hidden bg-white">

            {/* Toolbar */}
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div className="flex items-center gap-2">
                {/* Filename */}
                <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5">
                  <input
                    value={filename}
                    onChange={(e) => setFilename(e.target.value)}
                    placeholder="expenses"
                    className="w-32 bg-transparent text-sm font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none"
                  />
                  <span className="text-xs text-slate-400">.{format}</span>
                </div>
              </div>
              <button
                onClick={onClose}
                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
              >
                <X size={18} />
              </button>
            </div>

            {/* Summary bar */}
            <div
              className={cn(
                "mx-6 mt-5 flex items-center justify-between rounded-xl px-4 py-3",
                filtered.length === 0
                  ? "bg-amber-50 text-amber-700"
                  : "bg-emerald-50 text-emerald-800"
              )}
            >
              <div className="flex items-center gap-2.5">
                <div
                  className={cn(
                    "flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold",
                    filtered.length === 0
                      ? "bg-amber-200 text-amber-800"
                      : "bg-emerald-200 text-emerald-900"
                  )}
                >
                  {filtered.length}
                </div>
                <span className="text-sm font-medium">
                  {filtered.length === 0
                    ? "No records match these filters"
                    : `record${filtered.length !== 1 ? "s" : ""} will be exported`}
                </span>
              </div>
              {filtered.length > 0 && (
                <span className="font-mono text-sm font-semibold tabular-nums">
                  {formatCurrency(totalAmount)}
                </span>
              )}
            </div>

            {/* Preview */}
            <div className="flex-1 overflow-y-auto px-6 py-5">
              <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                <span>Preview</span>
                {filtered.length > 6 && (
                  <>
                    <ChevronRight size={12} />
                    <span className="font-normal normal-case tracking-normal text-slate-400">
                      showing first 6 of {filtered.length}
                    </span>
                  </>
                )}
              </div>

              {previewRows.length > 0 ? (
                <div className="overflow-hidden rounded-xl border border-slate-100">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50/80">
                        <th className="px-3 py-2.5 text-left font-semibold text-slate-400">Date</th>
                        <th className="px-3 py-2.5 text-left font-semibold text-slate-400">Category</th>
                        <th className="px-3 py-2.5 text-right font-semibold text-slate-400">Amount</th>
                        <th className="px-3 py-2.5 text-left font-semibold text-slate-400">Description</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {previewRows.map((e) => (
                        <tr key={e.id} className="transition-colors hover:bg-slate-50/60">
                          <td className="whitespace-nowrap px-3 py-2.5 text-slate-500">
                            {formatDate(e.date)}
                          </td>
                          <td className="px-3 py-2.5">
                            <CategoryBadge category={e.category} size="sm" />
                          </td>
                          <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-slate-800">
                            {formatCurrency(e.amount)}
                          </td>
                          <td className="max-w-[140px] truncate px-3 py-2.5 text-slate-500">
                            {e.description}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {filtered.length > 6 && (
                    <div className="border-t border-slate-100 bg-slate-50 px-3 py-2 text-center text-xs text-slate-400">
                      +{filtered.length - 6} more row{filtered.length - 6 !== 1 ? "s" : ""} not shown
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex h-40 items-center justify-center rounded-xl border border-dashed border-slate-200 text-sm text-slate-400">
                  Adjust filters to see records
                </div>
              )}
            </div>

            {/* Export action */}
            <div className="border-t border-slate-100 px-6 py-4">
              <Button
                onClick={handleExport}
                disabled={filtered.length === 0 || exportState !== "idle"}
                size="lg"
                className={cn(
                  "w-full transition-all",
                  exportState === "done" && "bg-emerald-500 hover:bg-emerald-500"
                )}
              >
                {exportState === "loading" && (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Preparing export…
                  </>
                )}
                {exportState === "done" && (
                  <>
                    <Check size={16} />
                    Exported successfully
                  </>
                )}
                {exportState === "idle" && (
                  <>
                    <Download size={16} />
                    {filtered.length > 0
                      ? `Export ${filtered.length} record${filtered.length !== 1 ? "s" : ""} as ${format.toUpperCase()}`
                      : "No records to export"}
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
