
import type { AnalysisResult } from "@/utils/codeAnalysis";
import type { CICDAnalysisResult } from "@/utils/cicdAnalysis";

export async function downloadPDFReport(
  result: AnalysisResult,
  cicdResult?: CICDAnalysisResult
) {
  const { jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const { score, metrics, issues } = result;

  const critical = issues.filter(
    (i) => i.type === "critical"
  ).length;

  const warnings = issues.filter(
    (i) => i.type === "warning"
  ).length;

  const info = issues.filter(
    (i) => i.type === "info"
  ).length;

  const advanced =
    metrics.metricsSource === "Python AST + tokenize" ||
    metrics.metricsSource === "Tree-sitter Java";

  const partial = issues.some((issue) =>
    [
      "Static Analysis Incomplete",
      "Advanced Analysis Unavailable",
      "Advanced Metrics Unavailable",
      "Java Compilation Failed",
    ].includes(issue.title)
  );

  const navy: [number, number, number] = [20, 38, 61];
  const blue: [number, number, number] = [37, 99, 235];
  const gray: [number, number, number] = [100, 116, 139];

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  let y = 58;

  doc.setFillColor(...navy);
  doc.rect(0, 0, pageWidth, 43, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(23);
  doc.text("AI CODE REVIEW", 14, 17);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(12);
  doc.text("Professional Code Analysis Report", 14, 26);

  doc.setFontSize(9);
  doc.text(
    `Generated: ${new Date().toLocaleString("en-IN")}`,
    14,
    35
  );

  const ensureSpace = (height: number) => {
    if (y + height > pageHeight - 20) {
      doc.addPage();
      y = 18;
    }
  };

  const heading = (text: string) => {
    ensureSpace(20);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(...navy);
    doc.text(text, 14, y);

    y += 6;
  };

  const paragraph = (text: string) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(...gray);

    const lines = doc.splitTextToSize(
      text,
      pageWidth - 28
    );

    for (const line of lines) {
      ensureSpace(5);
      doc.text(line, 14, y);
      y += 5;
    }

    y += 3;
  };

  const table = (
    headers: string[],
    rows: string[][]
  ) => {
    autoTable(doc, {
      startY: y,
      head: [headers],
      body: rows,
      theme: "striped",
      margin: {
        top: 16,
        bottom: 20,
        left: 14,
        right: 14,
      },
      styles: {
        font: "helvetica",
        fontSize: 9,
        cellPadding: 3,
        overflow: "linebreak",
        valign: "top",
      },
      headStyles: {
        fillColor: navy,
        textColor: 255,
      },
      alternateRowStyles: {
        fillColor: [241, 245, 249],
      },
      didDrawPage: (data) => {
        if (data.cursor) {
          y = data.cursor.y + 12;
        }
      },
    });
  };

  // 1. Quality overview

  doc.setFillColor(241, 245, 249);
  doc.roundedRect(14, 48, 182, 36, 3, 3, "F");

  doc.setFontSize(10);
  doc.setTextColor(...gray);
  doc.text("CODE QUALITY SCORE", 20, 57);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(27);
  doc.setTextColor(...blue);
  doc.text(`${score}/100`, 20, 71);

  doc.setFontSize(10);
  doc.setTextColor(...navy);

  doc.text(`Critical: ${critical}`, 120, 57);
  doc.text(`Warnings: ${warnings}`, 120, 64);
  doc.text(`Information: ${info}`, 120, 71);

  y = 96;

  heading("01. Analysis Overview");

  table(
    ["Property", "Result"],
    [
      [
        "Analysis status",
        partial
          ? "Partial assessment"
          : advanced
          ? "No incomplete checks reported"
          : "Local heuristic assessment",
      ],
      [
        "Metrics engine",
        metrics.metricsSource ?? "Local estimate",
      ],
      ["Total findings", String(issues.length)],
      ["Score type", "Heuristic assessment"],
    ]
  );

  // 2. Code metrics

  heading("02. Code Metrics");

  table(
    ["Metric", "Value"],
    [
      ["Total lines", String(metrics.linesOfCode)],
      ["Code lines", String(metrics.codeLines)],
      ["Comment lines", String(metrics.commentLines)],
      ["Blank lines", String(metrics.blankLines)],
      ["Functions / Methods", String(metrics.functions)],
      ["Type declarations", String(metrics.classes)],
      [
        advanced
          ? "Maximum complexity"
          : "Estimated complexity",
        String(metrics.complexity),
      ],
      [
        "Average complexity",
        metrics.averageComplexity?.toFixed(2) ??
          "Not measured",
      ],
      [
        "Total function complexity",
        String(
          metrics.totalFunctionComplexity ??
            "Not measured"
        ),
      ],
      [
        "Longest function / method",
        metrics.longestFunction !== undefined
          ? `${metrics.longestFunction} lines`
          : "Not measured",
      ],
    ]
  );

  // 3. Code composition chart

  heading("03. Code Composition");

  ensureSpace(42);

  const composition = [
    {
      label: "Code",
      value: metrics.codeLines,
      color: blue,
    },
    {
      label: "Comments",
      value: metrics.commentLines,
      color: [22, 163, 74] as [number, number, number],
    },
    {
      label: "Blank",
      value: metrics.blankLines,
      color: gray,
    },
  ];

  const maxLines = Math.max(
    1,
    ...composition.map((item) => item.value)
  );

  for (const item of composition) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(...navy);
    doc.text(item.label, 14, y + 4);

    doc.setFillColor(226, 232, 240);
    doc.rect(45, y, 125, 6, "F");

    if (item.value > 0) {
      doc.setFillColor(...item.color);
      doc.rect(
        45,
        y,
        (item.value / maxLines) * 125,
        6,
        "F"
      );
    }

    doc.text(String(item.value), 176, y + 4);

    y += 12;
  }

  y += 6;

  // 4. Maintainability

  heading("04. Maintainability Assessment");

  const complexityLevel = !advanced
    ? "Estimated"
    : metrics.complexity === 0
    ? "Not measured"
    : metrics.complexity <= 5
    ? "Low"
    : metrics.complexity <= 10
    ? "Moderate"
    : metrics.complexity <= 15
    ? "High"
    : "Very High";

  const longest = metrics.longestFunction;

  const lengthLevel =
    !advanced || longest === undefined
      ? "Not measured"
      : longest === 0
      ? "Not applicable"
      : longest <= 30
      ? "Short"
      : longest <= 60
      ? "Moderate"
      : longest <= 100
      ? "Long"
      : "Very Long";

  table(
    ["Assessment", "Result"],
    [
      ["Control-flow complexity", complexityLevel],
      ["Function / Method length", lengthLevel],
      [
        "Static analysis",
        partial || !advanced
          ? "Limited assessment"
          : critical > 0
          ? "Critical findings"
          : warnings > 0
          ? "Warnings found"
          : info > 0
          ? "Informational findings"
          : "No findings reported",
      ],
      ["Documentation quality", "Not assessed"],
      ["Test coverage", "Not measured"],
    ]
  );

  // 5. Detailed findings

  heading("05. Detailed Analysis Findings");

  if (issues.length === 0) {
    paragraph(
      "No findings were reported by the completed checks."
    );
  } else {
    table(
      ["Severity / Source", "Finding and recommendation"],
      issues.map((issue, index) => [
        `${issue.type.toUpperCase()}\n` +
          `${issue.source ?? "Local analyzer"}\n` +
          `Line: ${issue.line ?? "N/A"}`,

        `${index + 1}. ${issue.title}\n\n` +
          `${issue.description}\n\n` +
          `Recommendation: ${issue.suggestion}`,
      ])
    );
  }

  // 6. CI/CD analysis

  heading("06. CI/CD Assessment");

  if (cicdResult?.detected) {
    table(
      ["Property", "Result"],
      [
        ["Platform", String(cicdResult.platform)],
        [
          "Heuristic security score",
          `${cicdResult.securityScore}%`,
        ],
      ]
    );
  } else {
    paragraph(
      "No CI/CD configuration detected. Security score not measured."
    );
  }

  // 7. Limitations

  heading("07. Assessment Limitations");

  paragraph(
    "Quality scores and maintainability categories are advisory. " +
    "They do not guarantee software correctness or security. " +
    "Test coverage and documentation quality have not been measured. " +
    "Static analysis may produce false positives or miss defects."
  );

  paragraph(
    "Review this report for sensitive information before sharing it."
  );

  // Page numbers and footer

  const pageCount = doc.getNumberOfPages();

  for (let page = 1; page <= pageCount; page++) {
    doc.setPage(page);

    doc.setDrawColor(203, 213, 225);
    doc.line(
      14,
      pageHeight - 15,
      pageWidth - 14,
      pageHeight - 15
    );

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...gray);

    doc.text(
      "AI Code Review System | Analysis Report",
      14,
      pageHeight - 9
    );

    doc.text(
      `Page ${page} of ${pageCount}`,
      pageWidth - 14,
      pageHeight - 9,
      { align: "right" }
    );
  }

  const date = new Date().toISOString().split("T")[0];

  doc.save(`code-review-report-${date}.pdf`);
}
