import type { EnvParityReport, Severity } from "../core/types.js";

const ANSI = {
  red: "\u001B[31m",
  yellow: "\u001B[33m",
  green: "\u001B[32m",
  bold: "\u001B[1m",
  reset: "\u001B[0m",
};

function plural(count: number, singular: string): string {
  return `${String(count)} ${singular}${count === 1 ? "" : "s"}`;
}

function symbol(severity: Severity): string {
  return severity === "error" ? "×" : "!";
}

export function renderTerminal(report: EnvParityReport, color = true): string {
  const paint = (value: string, code: string): string =>
    color ? `${code}${value}${ANSI.reset}` : value;
  const lines = [paint("EnvParity", ANSI.bold), ""];

  if (report.findings.length === 0) {
    lines.push(paint("✓ No parity problems detected", ANSI.green), "");
  } else {
    for (const finding of report.findings) {
      const marker = symbol(finding.severity);
      const markerColor = finding.severity === "error" ? ANSI.red : ANSI.yellow;
      const label = finding.variable ?? finding.code;
      lines.push(
        `${paint(marker, markerColor)} ${label}`,
        `  ${finding.message}`,
        "",
      );
    }
  }

  if (report.dynamicReferenceCount > 0) {
    lines.push(
      `i ${plural(report.dynamicReferenceCount, "dynamic reference")} not classified`,
      "  Dynamic names cannot be resolved statically.",
      "",
    );
  }

  const nonUnreadableSkipped = report.skippedFiles.filter(
    ({ reason }) => reason !== "unreadable",
  );
  if (nonUnreadableSkipped.length > 0) {
    lines.push(
      `i ${plural(nonUnreadableSkipped.length, "file")} safely skipped`,
      "",
    );
  }

  const { errorCount, warningCount, verifiedCount } = report.summary;
  lines.push(
    `${plural(errorCount, "error")}, ${plural(warningCount, "warning")}, ${plural(verifiedCount, "variable")} verified`,
  );
  return `${lines.join("\n")}\n`;
}
