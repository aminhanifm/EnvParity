import type { EnvParityReport } from "../core/types.js";
import { renderJson } from "./json.js";
import { renderMarkdown } from "./markdown.js";
import { renderTerminal } from "./terminal.js";

export type ReportFormat = "terminal" | "json" | "markdown";

export function renderReport(
  report: EnvParityReport,
  format: ReportFormat,
  color = true,
): string {
  switch (format) {
    case "json":
      return renderJson(report);
    case "markdown":
      return renderMarkdown(report);
    case "terminal":
      return renderTerminal(report, color);
  }
}
