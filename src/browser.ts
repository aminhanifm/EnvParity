import { buildReport } from "./core/classify.js";
import type { EnvParityReport } from "./core/types.js";
import { extractJavaScript } from "./extractors/javascript.js";
import { extractPython } from "./extractors/python.js";
import { parseEnvExample } from "./parsers/env-example.js";

export interface AnalyzeTextOptions {
  exampleContent: string;
  sourceContent: string;
  sourceFile?: string;
  strictUnused?: boolean;
  ignore?: readonly string[];
}

export function analyzeText(options: AnalyzeTextOptions): EnvParityReport {
  const sourceFile = options.sourceFile ?? "src/config.ts";
  const extraction = sourceFile.toLowerCase().endsWith(".py")
    ? extractPython(options.sourceContent, sourceFile)
    : extractJavaScript(options.sourceContent, sourceFile);

  return buildReport({
    exampleFile: ".env.example",
    parsedExample: parseEnvExample(options.exampleContent),
    references: extraction.references,
    dynamicReferenceCount: extraction.dynamicReferences.length,
    skippedFiles: [],
    strictUnused: options.strictUnused ?? false,
    ignore: options.ignore ?? [],
  });
}
