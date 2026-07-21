export { analyzeProject } from "./core/analyze.js";
export { analyzeText, type AnalyzeTextOptions } from "./browser.js";
export { buildReport, type BuildReportOptions } from "./core/classify.js";
export { InputError } from "./core/errors.js";
export { normalizePath, relativePath } from "./core/paths.js";
export { compareText } from "./core/sort.js";
export {
  SCHEMA_VERSION,
  TOOL_NAME,
  TOOL_VERSION,
  type AnalyzeOptions,
  type EnvParityReport,
  type Finding,
  type FindingCode,
  type SourceReference,
} from "./core/types.js";
export { parseEnvExample } from "./parsers/env-example.js";
export { renderJson } from "./reporters/json.js";
export { renderMarkdown } from "./reporters/markdown.js";
export { renderTerminal } from "./reporters/terminal.js";
