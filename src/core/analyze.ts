import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { buildReport } from "./classify.js";
import { discoverSourceFiles, readSourceFile } from "./discovery.js";
import { InputError } from "./errors.js";
import { compareText, relativePath } from "./paths.js";
import {
  type AnalyzeOptions,
  type EnvParityReport,
  type SourceReference,
} from "./types.js";
import { extractJavaScript } from "../extractors/javascript.js";
import { extractPython } from "../extractors/python.js";
import { parseEnvExample } from "../parsers/env-example.js";

export async function analyzeProject(
  options: AnalyzeOptions,
): Promise<EnvParityReport> {
  const root = path.resolve(options.root);
  const examplePath = path.resolve(root, options.exampleFile ?? ".env.example");

  try {
    const rootStat = await stat(root);
    if (!rootStat.isDirectory()) throw new Error("not a directory");
  } catch {
    throw new InputError(
      "The selected scan directory does not exist or is not readable.",
    );
  }

  let exampleContent: string;
  try {
    const exampleStat = await stat(examplePath);
    if (!exampleStat.isFile()) throw new Error("not a file");
    exampleContent = await readFile(examplePath, "utf8");
  } catch {
    throw new InputError(
      "The selected example file does not exist or is not readable.",
    );
  }

  const parsed = parseEnvExample(exampleContent);
  const discovery = await discoverSourceFiles(root);
  const references: SourceReference[] = [];
  let dynamicReferenceCount = 0;
  const skippedFiles = [...discovery.skippedFiles];

  for (const file of discovery.files) {
    const readResult = await readSourceFile(
      root,
      file,
      options.maxFileSizeBytes,
    );
    if (readResult.skippedFile) {
      skippedFiles.push(readResult.skippedFile);
      continue;
    }

    const reportFile = relativePath(root, file);
    const result =
      path.extname(file).toLowerCase() === ".py"
        ? extractPython(readResult.content ?? "", reportFile)
        : extractJavaScript(readResult.content ?? "", reportFile);
    references.push(...result.references);
    dynamicReferenceCount += result.dynamicReferences.length;
  }

  skippedFiles.sort((left, right) => compareText(left.file, right.file));
  const reportExamplePath = relativePath(root, examplePath);

  return buildReport({
    exampleFile: reportExamplePath,
    parsedExample: parsed,
    references,
    dynamicReferenceCount,
    skippedFiles,
    strictUnused: options.strictUnused ?? false,
    ignore: options.ignore ?? [],
  });
}
