#!/usr/bin/env node
import {
  InputError,
  SCHEMA_VERSION,
  TOOL_NAME,
  TOOL_VERSION,
  analyzeProject,
  buildReport,
  compareText,
  extractJavaScript,
  extractPython,
  normalizePath,
  parseEnvExample,
  relativePath,
  renderJson,
  renderMarkdown,
  renderTerminal
} from "./chunk-JHWDHPVI.js";

// src/browser.ts
function analyzeText(options) {
  const sourceFile = options.sourceFile ?? "src/config.ts";
  const extraction = sourceFile.toLowerCase().endsWith(".py") ? extractPython(options.sourceContent, sourceFile) : extractJavaScript(options.sourceContent, sourceFile);
  return buildReport({
    exampleFile: ".env.example",
    parsedExample: parseEnvExample(options.exampleContent),
    references: extraction.references,
    dynamicReferenceCount: extraction.dynamicReferences.length,
    skippedFiles: [],
    strictUnused: options.strictUnused ?? false,
    ignore: options.ignore ?? []
  });
}
export {
  InputError,
  SCHEMA_VERSION,
  TOOL_NAME,
  TOOL_VERSION,
  analyzeProject,
  analyzeText,
  buildReport,
  compareText,
  normalizePath,
  parseEnvExample,
  relativePath,
  renderJson,
  renderMarkdown,
  renderTerminal
};
//# sourceMappingURL=index.js.map