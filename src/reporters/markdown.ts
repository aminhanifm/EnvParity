import type { EnvParityReport } from "../core/types.js";

function escapeCell(value: string): string {
  return value.replaceAll("|", "\\|").replaceAll("\n", " ");
}

export function renderMarkdown(report: EnvParityReport): string {
  const { errorCount, warningCount, verifiedCount } = report.summary;
  const lines = [
    "# EnvParity",
    "",
    `**${String(errorCount)} error${errorCount === 1 ? "" : "s"} · ${String(warningCount)} warning${warningCount === 1 ? "" : "s"} · ${String(verifiedCount)} variable${verifiedCount === 1 ? "" : "s"} verified**`,
    "",
  ];

  if (report.findings.length === 0) {
    lines.push("✅ No parity problems detected.", "");
  } else {
    lines.push("| Level | Variable | Finding |", "| --- | --- | --- |");
    for (const finding of report.findings) {
      const icon = finding.severity === "error" ? "❌ Error" : "⚠️ Warning";
      lines.push(
        `| ${icon} | ${escapeCell(finding.variable ?? "N/A")} | ${escapeCell(finding.message)} |`,
      );
    }
    lines.push("");
  }

  if (report.dynamicReferenceCount > 0) {
    lines.push(
      "## Informational",
      "",
      `- ${String(report.dynamicReferenceCount)} dynamic reference${report.dynamicReferenceCount === 1 ? " was" : "s were"} not classified because the variable name could not be resolved statically.`,
      "",
    );
  }

  if (report.skippedFiles.length > 0) {
    lines.push("## Skipped files", "", "| File | Reason |", "| --- | --- |");
    for (const skipped of report.skippedFiles) {
      lines.push(`| ${escapeCell(skipped.file)} | ${skipped.reason} |`);
    }
    lines.push("");
  }

  return `${lines.join("\n")}\n`;
}
