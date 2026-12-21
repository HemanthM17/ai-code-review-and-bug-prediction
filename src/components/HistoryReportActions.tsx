import { DeleteHistoryButton } from "@/components/DeleteHistoryButton";

import { useState } from "react";

import {
  Eye,
  EyeOff,
  FileText,
  FileJson,
  Loader2
} from "lucide-react";

import { Button } from "@/components/ui/button";

import {
  getHistoryReport,
  type HistoryDetail
} from "@/services/historyApi";

import {
  HISTORY_METRICS,
  formatHistoryMetric,
  downloadHistoryPDF,
  downloadHistoryJSON
} from "@/utils/historyReport";

import { toast } from "sonner";

interface HistoryReportActionsProps {
  reviewId: number;
  onDeleted: (id: number) => void;
}

type ReportAction = "view" | "pdf" | "json";

export function HistoryReportActions({
  reviewId,
  onDeleted
}: HistoryReportActionsProps) {

  const [busy, setBusy] =
    useState<ReportAction | null>(null);

  const [detail, setDetail] =
    useState<HistoryDetail | null>(null);

  const [expanded, setExpanded] =
    useState(false);

  async function handleAction(
    action: ReportAction
  ) {

    if (busy) return;

    if (action === "view" && expanded) {
      setExpanded(false);
      return;
    }

    setBusy(action);

    try {

      // Retrieve the report through the authenticated API.
      const report = await getHistoryReport(reviewId);

      if (action === "view") {

        setDetail(report);
        setExpanded(true);

      } else if (action === "pdf") {

        

        await downloadHistoryPDF(report);

        toast.success("PDF report generated.");

      } else {

        downloadHistoryJSON(report);

        toast.success("JSON report generated.");

      }

    } catch (error) {

      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to retrieve the report."
      );

    } finally {

      setBusy(null);

    }
  }

  return (

    <div className="mt-4 pt-4 border-t border-border space-y-4">

      <div className="flex flex-wrap gap-2">

        <Button
          variant="outline"
          size="sm"
          disabled={busy !== null}
          onClick={() => void handleAction("view")}
          aria-expanded={expanded}
        >

          {busy === "view" ? (

            <Loader2 className="h-4 w-4 mr-2 animate-spin" />

          ) : expanded ? (

            <EyeOff className="h-4 w-4 mr-2" />

          ) : (

            <Eye className="h-4 w-4 mr-2" />

          )}

          {expanded ? "Hide Report" : "View Report"}

        </Button>

        <Button
          variant="outline"
          size="sm"
          disabled={busy !== null}
          onClick={() => void handleAction("pdf")}
        >

          {busy === "pdf" ? (

            <Loader2 className="h-4 w-4 mr-2 animate-spin" />

          ) : (

            <FileText className="h-4 w-4 mr-2" />

          )}

          Download PDF

        </Button>

        <Button
          variant="outline"
          size="sm"
          disabled={busy !== null}
          onClick={() => void handleAction("json")}
        >

          {busy === "json" ? (

            <Loader2 className="h-4 w-4 mr-2 animate-spin" />

          ) : (

            <FileJson className="h-4 w-4 mr-2" />

          )}

          Download JSON

        </Button>

        {busy === null && (
          <DeleteHistoryButton
            reviewId={reviewId}
            onDeleted={onDeleted}
          />
        )}


      </div>

      {expanded && detail && (

        <div className="rounded-lg border border-border bg-background/50 p-4 space-y-4">

          <div>

            <h4 className="font-semibold">

              Historical Analysis Summary

            </h4>

            <p className="text-xs text-muted-foreground mt-1">

              Review #{detail.id} ·{" "}
              {detail.report.language.toUpperCase()}

            </p>

            <p className="text-xs text-muted-foreground">

              {new Date(detail.created_at).toLocaleString()}

            </p>

          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">

            {[
              {
                label: "Quality Score",
                value: `${detail.report.score}/100`
              },
              {
                label: "Critical",
                value: detail.report.issueCounts.critical
              },
              {
                label: "Warnings",
                value: detail.report.issueCounts.warning
              },
              {
                label: "Information",
                value: detail.report.issueCounts.info
              }
            ].map(item => (

              <div
                key={item.label}
                className="rounded-lg border border-border p-3"
              >

                <p className="text-xs text-muted-foreground">

                  {item.label}

                </p>

                <p className="font-bold text-lg mt-1">

                  {item.value}

                </p>

              </div>

            ))}

          </div>

          <h4 className="font-medium text-sm">

            Saved Code Metrics

          </h4>

          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">

            {HISTORY_METRICS.map(([key, label]) => (

              <div
                key={key}
                className="rounded-lg border border-border p-3"
              >

                <p className="text-xs text-muted-foreground">

                  {label}

                </p>

                <p className="font-semibold mt-1">

                  {formatHistoryMetric(
                    detail.report.metrics[key]
                  )}

                </p>

              </div>

            ))}

          </div>

          <p className="text-xs text-muted-foreground">

            This is a saved analysis summary.
            Original source code and detailed findings
            are not included. Quality scores are advisory
            and do not guarantee correctness or security.

          </p>

        </div>

      )}

    </div>

  );

}
