import type { DecisionMatrix } from "@/interfaces/DecisionMatrix";

/**
 * Serialize a DecisionMatrix into a CSV spreadsheet string.
 */
export function buildMatrixCsv(matrix: DecisionMatrix): string {
  try {
    const cell = (v: string | number) => {
      const s = String(v);
      return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
    };
    const header = ["Criterion", "Weight (%)", ...matrix.options, "Rationale"].map(cell).join(",");
    const rows = matrix.criteria_scores.map((row) =>
      [
        row.criterion,
        row.weight,
        ...matrix.options.map((opt) => row.scores.find((s) => s.option === opt)?.score ?? ""),
        row.rationale,
      ]
        .map(cell)
        .join(",")
    );
    const totals = [
      "Weighted Total (out of 10)",
      100,
      ...matrix.options.map((opt) => matrix.option_summaries.find((s) => s.option === opt)?.total ?? ""),
      matrix.recommendation,
    ]
      .map(cell)
      .join(",");

    return [header, ...rows, totals].join("\n");
  } catch (err) {
    throw new Error(err instanceof Error ? err.message : "Failed to build CSV export.");
  }
}

/**
 * Trigger a browser download for CSV, JSON, or Markdown report content.
 */
export function downloadReport(filename: string, content: string, mimeType: string): void {
  try {
    const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  } catch (err) {
    throw new Error(err instanceof Error ? err.message : `Failed to download ${filename}.`);
  }
}
