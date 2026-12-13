import { AwardIcon, DownloadIcon, TableIcon } from "lucide-react";
import { EmptyStateGate } from "@/components/EmptyStateGate";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { DecisionMatrixScreenProps } from "@/interfaces/ComponentProps";
import type { DecisionMatrix } from "@/interfaces/DecisionMatrix";
import { buildMatrixCsv, downloadReport } from "@/services/downloadService";
import { getAgentStatus } from "@/services/messageService";

/**
 * Decision Matrix screen displaying weighted scoring breakdown, winner summary, trade-offs, and CSV/JSON export.
 */
export function DecisionMatrixScreen({
  stream,
  onSelectScreen,
  onError,
}: DecisionMatrixScreenProps) {
  const activity = getAgentStatus(stream);
  const matrix = (stream.values as Record<string, unknown> | undefined)?.structured_response as
    | DecisionMatrix
    | undefined;
  const isReady = activity.tone === "done" && Boolean(matrix?.options?.length && matrix?.criteria_scores?.length);

  /**
   * Export the completed Decision Matrix as CSV or JSON.
   */
  function handleDownload(format: "csv" | "json") {
    try {
      if (!matrix) return;
      if (format === "csv") {
        downloadReport("decision-matrix.csv", buildMatrixCsv(matrix), "text/csv;charset=utf-8");
      } else {
        downloadReport("decision-matrix.json", JSON.stringify(matrix, null, 2), "application/json;charset=utf-8");
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to download decision matrix.");
    }
  }

  if (!isReady || !matrix) {
    return (
      <EmptyStateGate
        title="Decision Matrix"
        hasMessages={stream.messages.length > 0}
        statusLabel={activity.label}
        onNavigateChat={() => onSelectScreen("chat")}
      />
    );
  }

  const bestScore = Math.max(...matrix.option_summaries.map((s) => s.total));

  return (
    <section className="space-y-5 rounded-xl border border-border bg-card p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-base font-semibold text-foreground">
          <TableIcon className="size-5 text-primary" />
          <span>Final Decision Matrix</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge className="bg-primary/15 text-primary hover:bg-primary/20">
            {matrix.options.length} Options Evaluated
          </Badge>
          <Button type="button" size="sm" variant="outline" className="cursor-pointer" onClick={() => handleDownload("csv")}>
            <DownloadIcon className="mr-1.5 size-3.5" />
            Download CSV
          </Button>
          <Button type="button" size="sm" variant="outline" className="cursor-pointer" onClick={() => handleDownload("json")}>
            <DownloadIcon className="mr-1.5 size-3.5" />
            Download JSON
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full text-left text-xs">
          <thead className="bg-muted/60 text-foreground">
            <tr>
              <th className="p-3 font-semibold">Criterion</th>
              <th className="p-3 font-semibold">Weight</th>
              {matrix.options.map((opt) => (
                <th key={opt} className="p-3 font-semibold text-primary">
                  {opt}
                </th>
              ))}
              <th className="p-3 font-semibold">Rationale</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {matrix.criteria_scores.map((row) => (
              <tr key={row.criterion} className="hover:bg-muted/20">
                <td className="p-3 font-medium text-foreground">{row.criterion}</td>
                <td className="p-3 font-mono text-muted-foreground">{row.weight}%</td>
                {matrix.options.map((opt) => {
                  const match = row.scores.find((s) => s.option === opt);
                  return (
                    <td key={opt} className="p-3 font-mono text-foreground">
                      {match ? `${match.score}/10` : "-"}
                    </td>
                  );
                })}
                <td className="p-3 text-muted-foreground">{row.rationale}</td>
              </tr>
            ))}
            <tr className="bg-primary/5 font-semibold">
              <td className="p-3 text-foreground">Weighted Total</td>
              <td className="p-3 font-mono text-foreground">100%</td>
              {matrix.options.map((opt) => {
                const summary = matrix.option_summaries.find((s) => s.option === opt);
                return (
                  <td
                    key={opt}
                    className={`p-3 font-mono text-sm ${
                      summary?.total === bestScore ? "text-emerald-600 dark:text-emerald-400" : "text-primary"
                    }`}
                  >
                    {summary ? `${summary.total}/10` : "-"}
                  </td>
                );
              })}
              <td className="p-3" />
            </tr>
          </tbody>
        </table>
      </div>

      <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4">
        <div className="mb-1.5 flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-300">
          <AwardIcon className="size-4" />
          <span>Final Recommendation</span>
        </div>
        <p className="text-sm leading-relaxed text-foreground">{matrix.recommendation}</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {matrix.option_summaries.map((summary) => (
          <div key={summary.option} className="rounded-xl border border-border bg-background/60 p-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-foreground">{summary.option}</span>
              <Badge variant="secondary" className="font-mono">
                {summary.total}/10
              </Badge>
            </div>
            <ul className="list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-muted-foreground">
              {summary.tradeoffs.map((t, idx) => (
                <li key={idx}>{t}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
