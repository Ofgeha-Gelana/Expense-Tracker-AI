"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import {
  X,
  LayoutGrid,
  Mail,
  CalendarDays,
  Clock,
  Globe,
  Check,
  Loader2,
  Link2,
  Download,
  Trash2,
  Power,
  Plus,
  RefreshCw,
  ExternalLink,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Expense } from "@/lib/types";
import { cn } from "@/lib/utils";
import { formatCurrency, formatDate } from "@/lib/utils";
import {
  SERVICES,
  TEMPLATES,
  ServiceId,
  ExportRecord,
  ScheduleEntry,
  DateRangePreset,
  ExportFormat,
  loadHistory,
  addHistoryEntry,
  loadConnections,
  saveConnections,
  loadSchedules,
  saveSchedules,
  filterByDateRange,
  triggerDownload,
  generateShareId,
} from "@/lib/cloudExport";

// ── QR Code Canvas ────────────────────────────────────────────────────────────

function QRCanvas({ value, size = 120 }: { value: string; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const N = 25;
    const W = canvas.width;
    const cell = W / N;

    // FNV-1a hash for a deterministic pattern from the URL string
    let h = 2166136261;
    for (let i = 0; i < value.length; i++) {
      h ^= value.charCodeAt(i);
      h = (Math.imul(h, 16777619)) >>> 0;
    }

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, W);
    ctx.fillStyle = "#0f172a";

    const dot = (r: number, c: number) =>
      ctx.fillRect(c * cell + 0.5, r * cell + 0.5, cell - 1, cell - 1);

    // Finder pattern: a 7×7 square with hollow centre
    const finder = (sr: number, sc: number) => {
      for (let dr = 0; dr < 7; dr++) {
        for (let dc = 0; dc < 7; dc++) {
          const outer = dr === 0 || dr === 6 || dc === 0 || dc === 6;
          const inner = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
          if (outer || inner) dot(sr + dr, sc + dc);
        }
      }
    };

    finder(0, 0);
    finder(0, N - 7);
    finder(N - 7, 0);

    // Timing stripes
    for (let i = 8; i < N - 8; i++) {
      if (i % 2 === 0) { dot(6, i); dot(i, 6); }
    }

    // Mark reserved zones so we don't draw over them
    const reserved = new Set<string>();
    for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) reserved.add(`${r},${c}`);
    for (let r = 0; r < 9; r++) for (let c = N - 9; c < N; c++) reserved.add(`${r},${c}`);
    for (let r = N - 9; r < N; r++) for (let c = 0; c < 9; c++) reserved.add(`${r},${c}`);
    for (let i = 0; i < N; i++) { reserved.add(`6,${i}`); reserved.add(`${i},6`); }

    // Data modules — deterministic from hash
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        if (reserved.has(`${r},${c}`)) continue;
        const idx = r * N + c;
        const bit = (Math.imul(h ^ idx, 0x9e3779b9)) >>> 0;
        if (bit % 3 > 0) dot(r, c);
      }
    }

    // Centre logo: clear area, draw indigo square, draw $ glyph
    const ls = cell * 5;
    const lx = (W - ls) / 2;
    const ly = (W - ls) / 2;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(lx - 2, ly - 2, ls + 4, ls + 4);

    ctx.fillStyle = "#6366f1";
    ctx.beginPath();
    // Manual rounded rect so we don't rely on ctx.roundRect availability
    const r6 = 5;
    ctx.moveTo(lx + r6, ly);
    ctx.lineTo(lx + ls - r6, ly);
    ctx.quadraticCurveTo(lx + ls, ly, lx + ls, ly + r6);
    ctx.lineTo(lx + ls, ly + ls - r6);
    ctx.quadraticCurveTo(lx + ls, ly + ls, lx + ls - r6, ly + ls);
    ctx.lineTo(lx + r6, ly + ls);
    ctx.quadraticCurveTo(lx, ly + ls, lx, ly + ls - r6);
    ctx.lineTo(lx, ly + r6);
    ctx.quadraticCurveTo(lx, ly, lx + r6, ly);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.font = `bold ${Math.round(cell * 3)}px system-ui`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("$", W / 2, W / 2 + 1);
  }, [value]);

  return (
    <canvas
      ref={ref}
      width={size}
      height={size}
      className="rounded-xl border border-slate-100 shadow-sm"
    />
  );
}

// ── Relative time ─────────────────────────────────────────────────────────────

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  const hours = Math.floor(mins / 60);
  const days = Math.floor(hours / 24);
  if (mins < 2) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

// ── Templates Tab ─────────────────────────────────────────────────────────────

type ExportingState = { id: string; phase: "loading" | "done" } | null;
type ShareState = { id: string; shareId: string; copied: boolean } | null;

function TemplatesContent({ expenses }: { expenses: Expense[] }) {
  const [exporting, setExporting] = useState<ExportingState>(null);
  const [sharing, setSharing] = useState<ShareState>(null);

  async function handleExport(t: (typeof TEMPLATES)[0]) {
    setExporting({ id: t.id, phase: "loading" });
    await new Promise((r) => setTimeout(r, 900));
    const filtered = filterByDateRange(expenses, t.dateRange);
    triggerDownload(filtered, t.format, t.id.replace(/_/g, "-"));
    addHistoryEntry({
      id: `h-${Date.now()}`,
      timestamp: new Date().toISOString(),
      templateName: t.name,
      format: t.format,
      destination: "Download",
      recordCount: filtered.length,
      totalAmount: filtered.reduce((s, e) => s + e.amount, 0),
      filename: t.id.replace(/_/g, "-"),
    });
    setExporting({ id: t.id, phase: "done" });
    setTimeout(() => setExporting(null), 2200);
  }

  function handleShare(t: (typeof TEMPLATES)[0]) {
    const shareId = generateShareId();
    setSharing({ id: t.id, shareId, copied: false });
  }

  const shareUrl = sharing
    ? `${typeof window !== "undefined" ? window.location.origin : "https://expenses.app"}/shared/${sharing.shareId}`
    : "";

  function copyLink() {
    if (!sharing) return;
    navigator.clipboard.writeText(shareUrl).then(() => {
      setSharing((s) => (s ? { ...s, copied: true } : null));
      setTimeout(() => setSharing((s) => (s ? { ...s, copied: false } : null)), 2000);
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">Export Templates</h2>
        <p className="text-sm text-slate-500 mt-0.5">
          Pre-configured exports for common use cases. One click to download or share a live link.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        {TEMPLATES.map((t) => {
          const isLoading = exporting?.id === t.id && exporting.phase === "loading";
          const isDone = exporting?.id === t.id && exporting.phase === "done";
          const isSharing = sharing?.id === t.id;
          const filtered = filterByDateRange(expenses, t.dateRange);

          return (
            <div
              key={t.id}
              className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm transition-shadow hover:shadow-md"
              style={{ borderTopColor: t.accentColor, borderTopWidth: 3 }}
            >
              <div className="flex items-start justify-between mb-3">
                <div
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-xl"
                  style={{ background: t.gradientFrom }}
                >
                  {t.emoji}
                </div>
                <span
                  className="rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider"
                  style={{ background: t.gradientFrom, color: t.accentColor }}
                >
                  {t.format}
                </span>
              </div>

              <h3 className="font-semibold text-slate-900 mb-1">{t.name}</h3>
              <p className="text-xs text-slate-500 mb-1 leading-relaxed">{t.description}</p>
              <p className="text-xs text-slate-400 mb-4">
                {filtered.length} record{filtered.length !== 1 ? "s" : ""} ·{" "}
                {formatCurrency(filtered.reduce((s, e) => s + e.amount, 0))}
              </p>

              <div className="flex gap-2">
                <button
                  onClick={() => handleExport(t)}
                  disabled={isLoading}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-white transition-all disabled:opacity-70"
                  style={{ backgroundColor: isDone ? "#10b981" : t.accentColor }}
                >
                  {isLoading && <Loader2 size={12} className="animate-spin" />}
                  {isDone && <Check size={12} />}
                  {!isLoading && !isDone && <Download size={12} />}
                  {isLoading ? "Exporting…" : isDone ? "Done!" : "Export"}
                </button>
                <button
                  onClick={() => isSharing ? setSharing(null) : handleShare(t)}
                  className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50"
                >
                  <Link2 size={12} />
                  Share
                </button>
              </div>

              {isSharing && (
                <div className="mt-4 rounded-xl border border-indigo-100 bg-indigo-50 p-3">
                  <div className="flex gap-3">
                    <QRCanvas value={shareUrl} size={88} />
                    <div className="flex flex-col gap-1.5 min-w-0">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-indigo-500">
                        Shareable link
                      </p>
                      <p className="text-[10px] font-mono text-indigo-600 break-all leading-relaxed">
                        {shareUrl}
                      </p>
                      <button
                        onClick={copyLink}
                        className="mt-auto flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-white transition-all"
                        style={{ backgroundColor: sharing?.copied ? "#10b981" : "#6366f1" }}
                      >
                        {sharing?.copied ? <Check size={10} /> : <Link2 size={10} />}
                        {sharing?.copied ? "Copied!" : "Copy link"}
                      </button>
                    </div>
                  </div>
                  <p className="mt-2 text-[10px] text-indigo-400">View-only · expires in 7 days</p>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Send Tab ──────────────────────────────────────────────────────────────────

type SendPhase = "idle" | "sending" | "sent";

function SendContent({ expenses }: { expenses: Expense[] }) {
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState(
    `Expense Report — ${new Date().toLocaleString("en-US", { month: "long", year: "numeric" })}`
  );
  const [message, setMessage] = useState("");
  const [format, setFormat] = useState<"pdf" | "csv">("pdf");
  const [range, setRange] = useState<DateRangePreset>("this_month");
  const [phase, setPhase] = useState<SendPhase>("idle");

  const RANGES: { id: DateRangePreset; label: string }[] = [
    { id: "this_month", label: "This month" },
    { id: "last_30_days", label: "Last 30 days" },
    { id: "this_year", label: "This year" },
    { id: "all_time", label: "All time" },
  ];

  const filtered = filterByDateRange(expenses, range);
  const total = filtered.reduce((s, e) => s + e.amount, 0);

  async function handleSend() {
    if (!email || phase !== "idle") return;
    setPhase("sending");
    await new Promise((r) => setTimeout(r, 1600));
    addHistoryEntry({
      id: `h-${Date.now()}`,
      timestamp: new Date().toISOString(),
      format,
      destination: `Email → ${email}`,
      recordCount: filtered.length,
      totalAmount: total,
      filename: "expense-report",
    });
    setPhase("sent");
  }

  if (phase === "sent") {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100 text-4xl">
          ✉️
        </div>
        <h2 className="text-xl font-semibold text-slate-900 mb-2">Report sent!</h2>
        <p className="text-sm text-slate-500 mb-1">
          Delivered to <span className="font-semibold text-slate-800">{email}</span>
        </p>
        <p className="text-xs text-slate-400 mb-8">
          {filtered.length} records · {formatCurrency(total)}
        </p>
        <Button variant="secondary" onClick={() => setPhase("idle")}>
          Send another
        </Button>
      </div>
    );
  }

  return (
    <div className="max-w-lg space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">Email Report</h2>
        <p className="text-sm text-slate-500 mt-0.5">
          Send a formatted expense report straight to any inbox.
        </p>
      </div>

      <div className="space-y-4">
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">To</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="recipient@example.com"
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">Subject</label>
          <input
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">Date range</label>
          <div className="flex flex-wrap gap-2">
            {RANGES.map((r) => (
              <button
                key={r.id}
                onClick={() => setRange(r.id)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-medium transition-all",
                  range === r.id
                    ? "border-indigo-600 bg-indigo-600 text-white"
                    : "border-slate-200 text-slate-600 hover:border-indigo-300 hover:text-indigo-600"
                )}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">Attachment format</label>
          <div className="flex gap-4">
            {(["pdf", "csv"] as const).map((f) => (
              <label key={f} className="flex cursor-pointer items-center gap-2">
                <div
                  className={cn(
                    "flex h-4 w-4 items-center justify-center rounded-full border-2 transition-all",
                    format === f ? "border-indigo-600" : "border-slate-300"
                  )}
                >
                  {format === f && <div className="h-1.5 w-1.5 rounded-full bg-indigo-600" />}
                </div>
                <input
                  type="radio"
                  className="sr-only"
                  checked={format === f}
                  onChange={() => setFormat(f)}
                />
                <span className="text-sm font-medium text-slate-700 uppercase">{f}</span>
              </label>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">
            Message{" "}
            <span className="font-normal text-slate-400">(optional)</span>
          </label>
          <textarea
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Add a note for the recipient…"
            className="w-full resize-none rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
      </div>

      <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-4 py-3 text-sm">
        <span className="text-slate-600">
          Attaching <span className="font-semibold text-slate-900">{filtered.length}</span> records
        </span>
        <span className="font-mono font-semibold tabular-nums text-slate-900">
          {formatCurrency(total)}
        </span>
      </div>

      <Button
        size="lg"
        className="w-full"
        onClick={handleSend}
        disabled={!email || phase !== "idle"}
      >
        {phase === "sending" ? (
          <><Loader2 size={16} className="animate-spin" /> Sending…</>
        ) : (
          <><Mail size={16} /> Send report</>
        )}
      </Button>
    </div>
  );
}

// ── Schedule Tab ──────────────────────────────────────────────────────────────

const FREQ_LABELS: Record<string, string> = { weekly: "Weekly", monthly: "Monthly" };
const DEST_OPTIONS = ["Email", "Download", "Google Sheets", "Dropbox", "OneDrive"];

function ScheduleContent() {
  const [schedules, setSchedules] = useState<ScheduleEntry[]>([]);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("Monthly Backup");
  const [newFreq, setNewFreq] = useState<"weekly" | "monthly">("monthly");
  const [newDest, setNewDest] = useState("Email");
  const [newFormat, setNewFormat] = useState<ExportFormat>("csv");

  useEffect(() => { setSchedules(loadSchedules()); }, []);

  function persist(s: ScheduleEntry[]) {
    setSchedules(s);
    saveSchedules(s);
  }

  function nextRunDate(freq: "weekly" | "monthly"): string {
    const d = new Date();
    if (freq === "monthly") {
      d.setMonth(d.getMonth() + 1);
      d.setDate(1);
    } else {
      d.setDate(d.getDate() + (7 - d.getDay()));
    }
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function createSchedule() {
    const entry: ScheduleEntry = {
      id: `s-${Date.now()}`,
      name: newName || "Untitled Schedule",
      frequency: newFreq,
      destination: newDest,
      format: newFormat,
      enabled: true,
      nextRun: nextRunDate(newFreq),
      createdAt: new Date().toISOString(),
    };
    persist([entry, ...schedules]);
    setCreating(false);
    setNewName("Monthly Backup");
  }

  function toggleSchedule(id: string) {
    persist(schedules.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s)));
  }

  function deleteSchedule(id: string) {
    persist(schedules.filter((s) => s.id !== id));
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Scheduled Exports</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Set up recurring exports so your data is always ready.
          </p>
        </div>
        {!creating && (
          <Button variant="secondary" size="sm" onClick={() => setCreating(true)}>
            <Plus size={14} /> New schedule
          </Button>
        )}
      </div>

      {creating && (
        <div className="rounded-2xl border-2 border-indigo-100 bg-indigo-50 p-5 space-y-4">
          <p className="text-sm font-semibold text-indigo-900">New Schedule</p>
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-600">Name</label>
              <input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-2 block text-xs font-medium text-slate-600">Frequency</label>
              <div className="flex gap-2">
                {(["weekly", "monthly"] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => setNewFreq(f)}
                    className={cn(
                      "flex-1 rounded-lg py-1.5 text-xs font-semibold transition-all border",
                      newFreq === f
                        ? "bg-indigo-600 text-white border-indigo-600"
                        : "bg-white border-slate-200 text-slate-600 hover:border-indigo-300"
                    )}
                  >
                    {FREQ_LABELS[f]}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Format</label>
              <select
                value={newFormat}
                onChange={(e) => setNewFormat(e.target.value as ExportFormat)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none"
              >
                <option value="csv">CSV</option>
                <option value="json">JSON</option>
                <option value="pdf">PDF</option>
              </select>
            </div>
            <div className="col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-600">Destination</label>
              <select
                value={newDest}
                onChange={(e) => setNewDest(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none"
              >
                {DEST_OPTIONS.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
          </div>
          <div className="flex gap-2 pt-1">
            <Button size="sm" onClick={createSchedule}>Create schedule</Button>
            <Button variant="ghost" size="sm" onClick={() => setCreating(false)}>Cancel</Button>
          </div>
        </div>
      )}

      {schedules.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 py-16 text-center">
          <div className="mb-3 text-3xl">⏰</div>
          <p className="text-sm font-medium text-slate-700">No schedules yet</p>
          <p className="text-xs text-slate-400 mt-1">
            Automated exports save you from remembering to do it yourself.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {schedules.map((s) => (
            <div
              key={s.id}
              className={cn(
                "flex items-center gap-4 rounded-2xl border p-4 transition-all",
                s.enabled ? "border-slate-100 bg-white" : "border-slate-100 bg-slate-50 opacity-60"
              )}
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <p className="text-sm font-semibold text-slate-900">{s.name}</p>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                      s.enabled ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"
                    )}
                  >
                    {s.enabled ? "Active" : "Paused"}
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  {FREQ_LABELS[s.frequency]} · {s.format.toUpperCase()} → {s.destination}
                </p>
                {s.enabled && (
                  <p className="mt-0.5 text-xs text-slate-400">
                    Next run: {formatDate(s.nextRun)}
                  </p>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  onClick={() => toggleSchedule(s.id)}
                  className={cn(
                    "flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all",
                    s.enabled
                      ? "text-slate-500 hover:bg-slate-100"
                      : "text-indigo-600 hover:bg-indigo-50"
                  )}
                >
                  <Power size={12} />
                  {s.enabled ? "Pause" : "Resume"}
                </button>
                <button
                  onClick={() => deleteSchedule(s.id)}
                  className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-500"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── History Tab ───────────────────────────────────────────────────────────────

const FORMAT_PILL: Record<string, string> = {
  csv: "bg-emerald-100 text-emerald-700",
  json: "bg-violet-100 text-violet-700",
  pdf: "bg-rose-100 text-rose-700",
};

const DEST_EMOJI: Record<string, string> = {
  Download: "💾",
  "Google Sheets": "📊",
  Dropbox: "📦",
  OneDrive: "☁️",
  Notion: "📝",
  Slack: "💬",
};

function destEmoji(dest: string): string {
  if (dest.startsWith("Email")) return "✉️";
  for (const [key, emoji] of Object.entries(DEST_EMOJI)) {
    if (dest.includes(key)) return emoji;
  }
  return "💾";
}

function HistoryContent({ expenses }: { expenses: Expense[] }) {
  const [history, setHistory] = useState<ExportRecord[]>([]);
  const [reexporting, setReexporting] = useState<string | null>(null);

  useEffect(() => { setHistory(loadHistory()); }, []);

  async function handleReexport(entry: ExportRecord) {
    setReexporting(entry.id);
    await new Promise((r) => setTimeout(r, 700));
    const filtered = filterByDateRange(expenses, "all_time").slice(0, entry.recordCount);
    triggerDownload(filtered, entry.format, entry.filename);
    setReexporting(null);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Export History</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Every export logged here — re-download any previous report.
          </p>
        </div>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
          {history.length} exports
        </span>
      </div>

      <div className="space-y-2">
        {history.map((entry) => (
          <div
            key={entry.id}
            className="flex items-center gap-4 rounded-xl border border-slate-100 bg-white p-4 transition-colors hover:border-slate-200"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-base">
              {destEmoji(entry.destination)}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-0.5">
                <p className="truncate text-sm font-medium text-slate-900">
                  {entry.templateName ?? entry.filename}
                </p>
                <span
                  className={cn(
                    "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase",
                    FORMAT_PILL[entry.format] ?? "bg-slate-100 text-slate-600"
                  )}
                >
                  {entry.format}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                {entry.destination} · {entry.recordCount} records ·{" "}
                {formatCurrency(entry.totalAmount)}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <span className="text-xs text-slate-400">{relativeTime(entry.timestamp)}</span>
              <button
                onClick={() => handleReexport(entry)}
                disabled={reexporting === entry.id}
                className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 disabled:opacity-50"
              >
                {reexporting === entry.id ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : (
                  <RefreshCw size={12} />
                )}
                Re-export
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Connect Tab ───────────────────────────────────────────────────────────────

function ConnectContent() {
  const [connections, setConnections] = useState<Partial<Record<ServiceId, boolean>>>({});
  const [connecting, setConnecting] = useState<ServiceId | null>(null);

  useEffect(() => { setConnections(loadConnections()); }, []);

  const connectedCount = Object.values(connections).filter(Boolean).length;

  async function handleConnect(id: ServiceId) {
    setConnecting(id);
    await new Promise((r) => setTimeout(r, 1800));
    const updated = { ...connections, [id]: !connections[id] };
    setConnections(updated);
    saveConnections(updated);
    setConnecting(null);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Integrations</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Connect your favourite tools and push data automatically.
          </p>
        </div>
        {connectedCount > 0 && (
          <div className="flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
            <div className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
            {connectedCount} connected
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3">
        {SERVICES.map((svc) => {
          const isConnected = !!connections[svc.id];
          const isConnecting = connecting === svc.id;

          return (
            <div
              key={svc.id}
              className="flex items-center gap-4 rounded-2xl border bg-white p-4 transition-all hover:shadow-sm"
              style={{
                borderLeftColor: isConnected ? svc.accentColor : "#e2e8f0",
                borderLeftWidth: 3,
              }}
            >
              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-2xl"
                style={{ background: `${svc.accentColor}18` }}
              >
                {svc.emoji}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <p className="text-sm font-semibold text-slate-900">{svc.name}</p>
                  {isConnected && (
                    <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                      <div className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                      Connected
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500">{svc.description}</p>
              </div>
              <button
                onClick={() => handleConnect(svc.id)}
                disabled={isConnecting}
                className={cn(
                  "flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all",
                  isConnected
                    ? "border border-slate-200 text-slate-600 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                    : "text-white"
                )}
                style={!isConnected ? { backgroundColor: svc.accentColor } : undefined}
              >
                {isConnecting ? (
                  <><Loader2 size={12} className="animate-spin" /> Connecting…</>
                ) : isConnected ? (
                  <><ExternalLink size={12} /> Disconnect</>
                ) : (
                  <><Zap size={12} /> Connect</>
                )}
              </button>
            </div>
          );
        })}
      </div>

      <div className="rounded-xl border border-dashed border-slate-200 p-4 text-center">
        <p className="text-xs text-slate-400">
          More integrations coming — Airtable, Zapier, Google Drive, IFTTT, and more.
        </p>
      </div>
    </div>
  );
}

// ── Main ExportHub ────────────────────────────────────────────────────────────

type TabId = "templates" | "send" | "schedule" | "history" | "connect";

const TABS: { id: TabId; label: string; Icon: React.ElementType }[] = [
  { id: "templates", label: "Templates", Icon: LayoutGrid },
  { id: "send",      label: "Send",      Icon: Mail },
  { id: "schedule",  label: "Schedule",  Icon: CalendarDays },
  { id: "history",   label: "History",   Icon: Clock },
  { id: "connect",   label: "Connect",   Icon: Globe },
];

interface ExportHubProps {
  open: boolean;
  onClose: () => void;
  expenses: Expense[];
}

export function ExportHub({ open, onClose, expenses }: ExportHubProps) {
  const [tab, setTab] = useState<TabId>("templates");
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (open) requestAnimationFrame(() => setVisible(true));
    else setVisible(false);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, [open, onClose]);

  if (!open && !visible) return null;

  const totalAmount = expenses.reduce((s, e) => s + e.amount, 0);

  return (
    <div
      className={cn(
        "fixed inset-0 z-50 flex flex-col bg-white transition-opacity duration-200",
        visible ? "opacity-100" : "opacity-0 pointer-events-none"
      )}
    >
      {/* Top bar */}
      <div className="flex items-center justify-between border-b border-slate-100 px-6 py-3.5">
        <div className="flex items-center gap-3">
          <button
            onClick={onClose}
            className="text-sm text-slate-500 transition-colors hover:text-slate-800"
          >
            ← Dashboard
          </button>
          <span className="text-slate-200">/</span>
          <div className="flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center rounded-md bg-indigo-600 text-[11px] font-bold text-white">
              ↑
            </div>
            <span className="text-sm font-semibold text-slate-900">Export Hub</span>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <div className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
            {expenses.length} records synced
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar */}
        <aside className="flex w-52 shrink-0 flex-col border-r border-slate-100 bg-slate-50/50 px-3 py-5">
          <nav className="flex flex-col gap-1">
            {TABS.map(({ id, label, Icon }) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-all",
                  tab === id
                    ? "bg-white text-slate-900 shadow-sm ring-1 ring-slate-100"
                    : "text-slate-500 hover:bg-white/70 hover:text-slate-700"
                )}
              >
                <Icon
                  size={16}
                  className={tab === id ? "text-indigo-600" : "text-slate-400"}
                />
                {label}
              </button>
            ))}
          </nav>

          <div className="mt-auto border-t border-slate-100 pt-4">
            <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Your data
            </p>
            <div className="space-y-1.5 px-3">
              <div className="flex justify-between text-xs">
                <span className="text-slate-500">Total records</span>
                <span className="font-semibold text-slate-900">{expenses.length}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-500">Total value</span>
                <span className="font-mono text-[11px] font-semibold tabular-nums text-slate-900">
                  {formatCurrency(totalAmount)}
                </span>
              </div>
            </div>
          </div>
        </aside>

        {/* Content */}
        <main className="flex-1 overflow-y-auto p-8">
          {tab === "templates" && <TemplatesContent expenses={expenses} />}
          {tab === "send"      && <SendContent expenses={expenses} />}
          {tab === "schedule"  && <ScheduleContent />}
          {tab === "history"   && <HistoryContent expenses={expenses} />}
          {tab === "connect"   && <ConnectContent />}
        </main>
      </div>
    </div>
  );
}
