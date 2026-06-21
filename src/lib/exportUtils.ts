import { Expense } from "./types";

export type ExportFormat = "csv" | "json" | "pdf";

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
  const total = expenses.reduce((s, e) => s + e.amount, 0);
  return JSON.stringify(
    {
      exported_at: new Date().toISOString(),
      record_count: expenses.length,
      total_amount: parseFloat(total.toFixed(2)),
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

function exportAsPDF(expenses: Expense[], title: string) {
  const total = expenses.reduce((s, e) => s + e.amount, 0);
  const rows = expenses
    .map(
      (e) => `
      <tr>
        <td>${e.date}</td>
        <td><span class="cat">${e.category}</span></td>
        <td class="amount">$${e.amount.toFixed(2)}</td>
        <td>${e.description.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</td>
      </tr>`
    )
    .join("");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${title} — Expense Report</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif;
      font-size: 13px;
      color: #1e293b;
      padding: 40px 48px;
      line-height: 1.5;
    }
    header { margin-bottom: 32px; border-bottom: 2px solid #e2e8f0; padding-bottom: 20px; }
    h1 { font-size: 22px; font-weight: 700; letter-spacing: -0.3px; color: #0f172a; }
    .meta { margin-top: 6px; color: #64748b; font-size: 12px; }
    table { width: 100%; border-collapse: collapse; }
    thead tr { border-bottom: 1px solid #e2e8f0; }
    th {
      text-align: left;
      padding: 10px 12px;
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: #94a3b8;
    }
    td { padding: 10px 12px; border-bottom: 1px solid #f1f5f9; vertical-align: middle; }
    tr:last-child td { border-bottom: none; }
    .amount { font-variant-numeric: tabular-nums; text-align: right; font-weight: 500; }
    th:last-child, td:last-child { padding-right: 0; }
    .cat {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 100px;
      background: #f1f5f9;
      font-size: 11px;
      font-weight: 500;
      color: #475569;
    }
    tfoot tr { border-top: 2px solid #e2e8f0; }
    tfoot td { padding-top: 14px; font-weight: 700; font-size: 14px; }
    @media print { body { padding: 0; } }
  </style>
</head>
<body>
  <header>
    <h1>${title}</h1>
    <p class="meta">
      Generated ${new Date().toLocaleString("en-US", { dateStyle: "long", timeStyle: "short" })}
      &nbsp;·&nbsp; ${expenses.length} record${expenses.length !== 1 ? "s" : ""}
    </p>
  </header>
  <table>
    <thead>
      <tr>
        <th>Date</th>
        <th>Category</th>
        <th style="text-align:right">Amount</th>
        <th>Description</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
    <tfoot>
      <tr>
        <td colspan="2"></td>
        <td class="amount">$${total.toFixed(2)}</td>
        <td style="color:#64748b;font-size:12px;font-weight:400">Total across ${expenses.length} records</td>
      </tr>
    </tfoot>
  </table>
  <script>window.addEventListener("load", () => window.print());<\/script>
</body>
</html>`;

  const win = window.open("", "_blank");
  if (!win) {
    alert("Allow pop-ups to export PDF.");
    return;
  }
  win.document.write(html);
  win.document.close();
}

export function exportExpenses(
  expenses: Expense[],
  format: ExportFormat,
  filenameBase: string
) {
  const name = (filenameBase.trim() || "expenses").replace(/\s+/g, "_");
  if (format === "csv") {
    downloadBlob(new Blob([buildCSV(expenses)], { type: "text/csv" }), `${name}.csv`);
  } else if (format === "json") {
    downloadBlob(
      new Blob([buildJSON(expenses)], { type: "application/json" }),
      `${name}.json`
    );
  } else {
    exportAsPDF(expenses, name.replace(/_/g, " "));
  }
}
