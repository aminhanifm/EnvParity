import type { EnvParityReport } from "../core/types.js";

export function renderJson(report: EnvParityReport): string {
  return `${JSON.stringify(report, undefined, 2)}\n`;
}
