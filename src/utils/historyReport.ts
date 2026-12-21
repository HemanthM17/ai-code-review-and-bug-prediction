
import type { HistoryDetail } from "@/services/historyApi";

export const HISTORY_METRICS = [
  ["linesOfCode", "Total Lines"],
  ["codeLines", "Code Lines"],
  ["commentLines", "Comment Lines"],
  ["blankLines", "Blank Lines"],
  ["functions", "Functions / Methods"],
  ["classes", "Type Declarations"],
  ["complexity", "Complexity"],
  ["averageComplexity", "Average Complexity"],
  ["totalFunctionComplexity", "Total Function Complexity"],
  ["longestFunction", "Longest Function / Method"]
] as const;

export function formatHistoryMetric(
  value: number | undefined
): string {
  return typeof value === "number" && Number.isFinite(value)
    ? String(value)
    : "Not recorded";
}

export function downloadHistoryJSON(
  detail: HistoryDetail
) {
  const payload = {
    application: "AI Code Review System",
    reviewId: detail.id,
    createdAt: detail.created_at,
    exportedAt: new Date().toISOString(),
    report: detail.report,
    limitations: [
      "Historical summary only.",
      "Quality score is a client-reported heuristic.",
      "Original source code and detailed findings are not stored.",
      "Correctness and security are not guaranteed."
    ]
  };

  const blob = new Blob(
    [JSON.stringify(payload, null, 2)],
    { type: "application/json" }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = `review-${detail.id}-summary.json`;

  document.body.appendChild(link);
  link.click();
  link.remove();

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

export async function downloadHistoryPDF(
  detail: HistoryDetail
) {
  const { jsPDF } = await import("jspdf");

  const { default: autoTable } =
    await import("jspdf-autotable");

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4"
  });

  const report = detail.report;
  const counts = report.issueCounts;

  const navy: [number, number, number] =
    [20, 38, 61];

  const blue: [number, number, number] =
    [37, 99, 235];

  const gray: [number, number, number] =
    [100, 116, 139];

  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();

  const analysisDate = new Date(
    detail.created_at
  ).toISOString();

  // Report header
  doc.setFillColor(...navy);
  doc.rect(0, 0, width, 42, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.text("AI CODE REVIEW", 14, 16);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(12);
  doc.text("Historical Analysis Summary", 14, 25);

  doc.setFontSize(9);
  doc.text(`Review ID: #${detail.id}`, 14, 34);

  // Quality score
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(14, 48, width - 28, 35, 3, 3, "F");

  doc.setTextColor(...gray);
  doc.setFontSize(10);
  doc.text("CODE QUALITY SCORE", 20, 57);

  doc.setTextColor(...blue);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(27);
  doc.text(`${report.score}/100`, 20, 72);

  doc.setFontSize(10);
  doc.setTextColor(...navy);

  doc.text(`Critical: ${counts.critical}`, 120, 57);
  doc.text(`Warnings: ${counts.warning}`, 120, 64);
  doc.text(`Information: ${counts.info}`, 120, 71);

  let y = 94;

  function section(
    title: string,
    rows: string[][]
  ) {
    if (y + 30 > height - 20) {
      doc.addPage();
      y = 18;
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(...navy);
    doc.text(title, 14, y);

    autoTable(doc, {
      startY: y + 6,
      head: [["Property", "Value"]],
      body: rows,
      theme: "striped",

      margin: {
        top: 16,
        bottom: 20,
        left: 14,
        right: 14
      },

      styles: {
        font: "helvetica",
        fontSize: 9,
        cellPadding: 3,
        overflow: "linebreak"
      },

      headStyles: {
        fillColor: navy,
        textColor: 255
      },

      alternateRowStyles: {
        fillColor: [241, 245, 249]
      },

      didDrawPage: data => {
        if (data.cursor) {
          y = data.cursor.y + 12;
        }
      }
    });
  }

  section("01. Review Information", [
    ["Review ID", `#${detail.id}`],
    ["Language", report.language.toUpperCase()],
    ["Analysis date (UTC)", analysisDate],
    ["Export date (UTC)", new Date().toISOString()],
    ["Report version", report.reportVersion],
    ["Report type", "Historical summary"],
    ["Score type", "Client-reported heuristic"]
  ]);

  section("02. Code Metrics",
    HISTORY_METRICS.map(([key, label]) => [
      label,
      formatHistoryMetric(report.metrics[key])
    ])
  );

  section("03. Analysis Findings", [
    ["Critical findings", String(counts.critical)],
    ["Warnings", String(counts.warning)],
    ["Informational findings", String(counts.info)],
    [
      "Total recorded findings",
      String(
        counts.critical +
        counts.warning +
        counts.info
      )
    ]
  ]);

  section("04. Assessment Limitations", [
    ["Source code", "Not stored"],
    ["Detailed findings", "Not stored"],
    ["Analysis completeness", "Not recorded"],
    ["Metrics engine", "Not recorded"],
    ["Test coverage", "Not measured"],
    ["Documentation quality", "Not assessed"],
    [
      "Quality score",
      "Advisory estimate; not a guarantee of correctness."
    ],
    [
      "Security",
      "This summary does not certify software security."
    ]
  ]);

  // Page footer
  const pageCount = doc.getNumberOfPages();

  for (let page = 1; page <= pageCount; page++) {
    doc.setPage(page);

    doc.setDrawColor(203, 213, 225);
    doc.line(14, height - 15, width - 14, height - 15);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...gray);

    doc.text(
      `AI Code Review System | Review #${detail.id}`,
      14,
      height - 9
    );

    doc.text(
      `Page ${page} of ${pageCount}`,
      width - 14,
      height - 9,
      { align: "right" }
    );
  }

  doc.save(`review-${detail.id}-summary.pdf`);
}
