import { Expense } from "./types";

export type ExportFormat = "csv" | "json" | "pdf";
export type ScheduleFrequency = "weekly" | "monthly";
export type DateRangePreset = "this_month" | "last_30_days" | "this_year" | "all_time";

export type ServiceId =
  | "google_sheets"
  | "dropbox"
  | "onedrive"
  | "notion"
  | "slack";

export interface ServiceDef {
  id: ServiceId;
  name: string;
  emoji: string;
  accentColor: string;
  description: string;
}

export interface TemplateDef {
  id: string;
  name: string;
  description: string;
  emoji: string;
  format: ExportFormat;
  dateRange: DateRangePreset;
  accentColor: string;
  gradientFrom: string;
  gradientTo: string;
}

export interface ExportRecord {
  id: string;
  timestamp: string;
  templateName?: string;
  format: ExportFormat;
  destination: string;
  recordCount: number;
  totalAmount: number;
  filename: string;
}

export interface ScheduleEntry {
  id: string;
  name: string;
  frequency: ScheduleFrequency;
  destination: string;
  format: ExportFormat;
  enabled: boolean;
  nextRun: string;
  createdAt: string;
}

export const SERVICES: ServiceDef[] = [
  { id: "google_sheets", name: "Google Sheets", emoji: "📊", accentColor: "#34A853", description: "Sync rows directly to a live spreadsheet" },
  { id: "dropbox", name: "Dropbox", emoji: "📦", accentColor: "#0061FF", description: "Automatically back up exports to your Dropbox" },
  { id: "onedrive", name: "OneDrive", emoji: "☁️", accentColor: "#0078D4", description: "Push reports to Microsoft OneDrive for Business" },
  { id: "notion", name: "Notion", emoji: "📝", accentColor: "#6B7280", description: "Write expense rows into a Notion database" },
  { id: "slack", name: "Slack", emoji: "💬", accentColor: "#4A154B", description: "Send a summary digest to any Slack channel" },
];

export const TEMPLATES: TemplateDef[] = [
  {
    id: "tax_report",
    name: "Tax Report",
    description: "Full-year expenses organized for tax filing",
    emoji: "🧾",
    format: "csv",
    dateRange: "this_year",
    accentColor: "#f59e0b",
    gradientFrom: "#fef3c7",
    gradientTo: "#fde68a",
  },
  {
    id: "monthly_summary",
    name: "Monthly Summary",
    description: "This month's spending with category totals",
    emoji: "📅",
    format: "csv",
    dateRange: "this_month",
    accentColor: "#6366f1",
    gradientFrom: "#eef2ff",
    gradientTo: "#e0e7ff",
  },
  {
    id: "last_30_days",
    name: "Rolling 30 Days",
    description: "A moving window — good for recurring budget reviews",
    emoji: "📈",
    format: "json",
    dateRange: "last_30_days",
    accentColor: "#10b981",
    gradientFrom: "#d1fae5",
    gradientTo: "#a7f3d0",
  },
  {
    id: "full_archive",
    name: "Full Archive",
    description: "Every expense on record — complete data export",
    emoji: "🗄️",
    format: "json",
    dateRange: "all_time",
    accentColor: "#8b5cf6",
    gradientFrom: "#ede9fe",
    gradientTo: "#ddd6fe",
  },
];

// ── LocalStorage keys ─────────────────────────────────────────────────────────

const HISTORY_KEY = "expense-tracker-export-history";
const CONNECTIONS_KEY = "expense-tracker-connections";
const SCHEDULES_KEY = "expense-tracker-schedules";

// ── Seed data ─────────────────────────────────────────────────────────────────

const MOCK_HISTORY: ExportRecord[] = [
  { id: "h1", timestamp: "2026-06-20T14:30:00Z", templateName: "Monthly Summary", format: "csv", destination: "Download", recordCount: 47, totalAmount: 1823.45, filename: "monthly-summary-june" },
  { id: "h2", timestamp: "2026-06-15T09:00:00Z", format: "pdf", destination: "Email → you@example.com", recordCount: 47, totalAmount: 1823.45, filename: "expense-report-june" },
  { id: "h3", timestamp: "2026-05-31T18:00:00Z", templateName: "Tax Report", format: "csv", destination: "Google Sheets", recordCount: 132, totalAmount: 4567.89, filename: "tax-report-2026" },
  { id: "h4", timestamp: "2026-04-30T12:00:00Z", format: "json", destination: "Dropbox", recordCount: 98, totalAmount: 3201.15, filename: "expenses-april" },
  { id: "h5", timestamp: "2026-03-31T09:00:00Z", templateName: "Monthly Summary", format: "pdf", destination: "Download", recordCount: 89, totalAmount: 2890.0, filename: "monthly-summary-march" },
];

// ── Persistence helpers ───────────────────────────────────────────────────────

export function loadHistory(): ExportRecord[] {
  if (typeof window === "undefined") return MOCK_HISTORY;
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(MOCK_HISTORY));
      return MOCK_HISTORY;
    }
    return JSON.parse(raw) as ExportRecord[];
  } catch {
    return MOCK_HISTORY;
  }
}

export function addHistoryEntry(entry: ExportRecord): void {
  if (typeof window === "undefined") return;
  const history = loadHistory();
  localStorage.setItem(HISTORY_KEY, JSON.stringify([entry, ...history].slice(0, 50)));
}

export function loadConnections(): Partial<Record<ServiceId, boolean>> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(CONNECTIONS_KEY);
    return raw ? (JSON.parse(raw) as Partial<Record<ServiceId, boolean>>) : {};
  } catch {
    return {};
  }
}

export function saveConnections(c: Partial<Record<ServiceId, boolean>>): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(CONNECTIONS_KEY, JSON.stringify(c));
}

export function loadSchedules(): ScheduleEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(SCHEDULES_KEY);
    return raw ? (JSON.parse(raw) as ScheduleEntry[]) : [];
  } catch {
    return [];
  }
}

export function saveSchedules(s: ScheduleEntry[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(SCHEDULES_KEY, JSON.stringify(s));
}

// ── Filtering ─────────────────────────────────────────────────────────────────

export function filterByDateRange(expenses: Expense[], range: DateRangePreset): Expense[] {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const monthStart = `${yyyy}-${mm}-01`;
  const yearStart = `${yyyy}-01-01`;

  const ago30 = new Date(now);
  ago30.setDate(now.getDate() - 30);
  const ago30Str = `${ago30.getFullYear()}-${String(ago30.getMonth() + 1).padStart(2, "0")}-${String(ago30.getDate()).padStart(2, "0")}`;

  switch (range) {
    case "this_month":   return expenses.filter((e) => e.date >= monthStart);
    case "this_year":    return expenses.filter((e) => e.date >= yearStart);
    case "last_30_days": return expenses.filter((e) => e.date >= ago30Str);
    case "all_time":     return expenses;
  }
}

// ── Download utilities ────────────────────────────────────────────────────────

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function buildCSV(expenses: Expense[]): string {
  const headers = ["Date", "Category", "Amount", "Description"];
  const rows = expenses.map((e) => [
    e.date,
    e.category,
    e.amount.toFixed(2),
    `"${e.description.replace(/"/g, '""')}"`,
  ]);
  return [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
}

function buildJSON(expenses: Expense[]): string {
  return JSON.stringify(
    {
      exported_at: new Date().toISOString(),
      record_count: expenses.length,
      total_amount: parseFloat(expenses.reduce((s, e) => s + e.amount, 0).toFixed(2)),
      expenses: expenses.map((e) => ({
        date: e.date,
        category: e.category,
        amount: e.amount,
        description: e.description,
      })),
    },
    null,
    2
  );
}

function buildPDFWindow(expenses: Expense[], title: string) {
  const total = expenses.reduce((s, e) => s + e.amount, 0);
  const rows = expenses
    .map(
      (e) =>
        `<tr><td>${e.date}</td><td><span class="cat">${e.category}</span></td><td class="amt">$${e.amount.toFixed(2)}</td><td>${e.description.replace(/</g, "&lt;")}</td></tr>`
    )
    .join("");
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"/><title>${title}</title><style>
    *{box-sizing:border-box;margin:0;padding:0}
    body{font-family:system-ui,sans-serif;font-size:13px;color:#1e293b;padding:40px 48px}
    h1{font-size:20px;font-weight:700;color:#0f172a;margin-bottom:4px}
    .meta{color:#64748b;font-size:12px;margin-bottom:24px}
    table{width:100%;border-collapse:collapse}
    th{text-align:left;padding:8px 12px;border-bottom:2px solid #e2e8f0;font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.5px;color:#94a3b8}
    td{padding:9px 12px;border-bottom:1px solid #f1f5f9}
    .cat{display:inline-block;padding:2px 8px;border-radius:100px;background:#f1f5f9;font-size:11px;font-weight:500}
    .amt{font-variant-numeric:tabular-nums;text-align:right;font-weight:600}
    tfoot td{border-top:2px solid #e2e8f0;padding-top:12px;font-weight:700}
    @media print{body{padding:0}}
  </style></head><body>
    <h1>${title}</h1>
    <p class="meta">Generated ${new Date().toLocaleString("en-US", { dateStyle: "long", timeStyle: "short" })} · ${expenses.length} records</p>
    <table><thead><tr><th>Date</th><th>Category</th><th style="text-align:right">Amount</th><th>Description</th></tr></thead>
    <tbody>${rows}</tbody>
    <tfoot><tr><td colspan="2"></td><td class="amt">$${total.toFixed(2)}</td><td style="color:#64748b;font-size:12px;font-weight:400">Total · ${expenses.length} records</td></tr></tfoot>
    </table>
    <script>window.addEventListener("load",()=>window.print())<\/script>
  </body></html>`;
  const w = window.open("", "_blank");
  if (!w) { alert("Allow pop-ups to export PDF."); return; }
  w.document.write(html);
  w.document.close();
}

export function triggerDownload(expenses: Expense[], format: ExportFormat, filename: string) {
  const name = (filename.trim() || "expenses").replace(/\s+/g, "-");
  if (format === "csv")       downloadBlob(new Blob([buildCSV(expenses)], { type: "text/csv" }), `${name}.csv`);
  else if (format === "json") downloadBlob(new Blob([buildJSON(expenses)], { type: "application/json" }), `${name}.json`);
  else                        buildPDFWindow(expenses, name.replace(/-/g, " "));
}

export function generateShareId(): string {
  return Math.random().toString(36).slice(2, 10);
}
