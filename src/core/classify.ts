import { compareText } from "./sort.js";
import {
  SCHEMA_VERSION,
  TOOL_NAME,
  TOOL_VERSION,
  type EnvParityReport,
  type Finding,
  type ParsedEnvExample,
  type SkippedFile,
  type SourceLocation,
  type SourceReference,
  type UsedVariable,
} from "./types.js";

const PUBLIC_PREFIXES = ["VITE_", "NEXT_PUBLIC_", "REACT_APP_", "PUBLIC_"];
const SENSITIVE_KEYWORDS = [
  "SECRET",
  "PASSWORD",
  "PRIVATE",
  "TOKEN",
  "CREDENTIAL",
];

export interface BuildReportOptions {
  exampleFile: string;
  parsedExample: ParsedEnvExample;
  references: SourceReference[];
  dynamicReferenceCount: number;
  skippedFiles: SkippedFile[];
  strictUnused?: boolean;
  ignore?: readonly string[];
}

function compareLocations(left: SourceLocation, right: SourceLocation): number {
  return compareText(left.file, right.file) || left.line - right.line;
}

function compareFindings(left: Finding, right: Finding): number {
  const severityOrder = { error: 0, warning: 1 } as const;
  return (
    severityOrder[left.severity] - severityOrder[right.severity] ||
    compareText(left.variable ?? "", right.variable ?? "") ||
    compareText(left.code, right.code) ||
    compareLocations(
      left.locations[0] ?? { file: "", line: 0 },
      right.locations[0] ?? { file: "", line: 0 },
    )
  );
}

function isSensitivePublicName(name: string): boolean {
  const upperName = name.toUpperCase();
  return (
    PUBLIC_PREFIXES.some((prefix) => upperName.startsWith(prefix)) &&
    SENSITIVE_KEYWORDS.some((keyword) => upperName.includes(keyword))
  );
}

function groupReferences(references: SourceReference[]): UsedVariable[] {
  const grouped = new Map<string, SourceReference[]>();
  for (const reference of references) {
    const current = grouped.get(reference.name) ?? [];
    current.push(reference);
    grouped.set(reference.name, current);
  }

  return [...grouped]
    .map(([name, variableReferences]) => ({
      name,
      references: variableReferences.sort(
        (left, right) =>
          compareLocations(left, right) || compareText(left.kind, right.kind),
      ),
    }))
    .sort((left, right) => compareText(left.name, right.name));
}

export function buildReport(options: BuildReportOptions): EnvParityReport {
  const ignored = new Set(options.ignore ?? []);
  const usedVariables = groupReferences(options.references);
  const documentedVariables = options.parsedExample.variables;
  const usedNames = new Set(usedVariables.map(({ name }) => name));
  const documentedNames = new Set(documentedVariables.map(({ name }) => name));
  const findings: Finding[] = [];

  for (const entry of options.parsedExample.invalidEntries) {
    const keyDescription = entry.key ? ` \`${entry.key}\`` : "";
    findings.push({
      code: "invalid-example-key",
      severity: "error",
      message: `Invalid environment-variable name${keyDescription}; expected [A-Za-z_][A-Za-z0-9_]*.`,
      locations: [{ file: options.exampleFile, line: entry.line }],
      ...(entry.key ? { variable: entry.key } : {}),
    });
  }

  for (const documented of documentedVariables) {
    if (documented.lines.length > 1 && !ignored.has(documented.name)) {
      findings.push({
        code: "duplicate-example-key",
        severity: "error",
        variable: documented.name,
        message: `Documented more than once in ${options.exampleFile} (lines ${documented.lines.join(", ")}).`,
        locations: documented.lines.map((line) => ({
          file: options.exampleFile,
          line,
        })),
      });
    }
  }

  for (const used of usedVariables) {
    if (!documentedNames.has(used.name) && !ignored.has(used.name)) {
      const first = used.references[0];
      if (!first) continue;
      findings.push({
        code: "missing-example-key",
        severity: "error",
        variable: used.name,
        message: `Used in ${first.file}:${String(first.line)} but missing from ${options.exampleFile}.`,
        locations: used.references.map(({ file, line }) => ({ file, line })),
      });
    }
  }

  for (const documented of documentedVariables) {
    if (!usedNames.has(documented.name) && !ignored.has(documented.name)) {
      findings.push({
        code: "unused-example-key",
        severity: options.strictUnused ? "error" : "warning",
        variable: documented.name,
        message: `Documented in ${options.exampleFile} but not detected in source code.`,
        locations: documented.lines.map((line) => ({
          file: options.exampleFile,
          line,
        })),
      });
    }
  }

  const allNames = new Set([...usedNames, ...documentedNames]);
  for (const name of [...allNames].sort(compareText)) {
    if (isSensitivePublicName(name) && !ignored.has(name)) {
      const used = usedVariables.find((candidate) => candidate.name === name);
      const documented = documentedVariables.find(
        (candidate) => candidate.name === name,
      );
      const locations = used
        ? used.references.map(({ file, line }) => ({ file, line }))
        : (documented?.lines.map((line) => ({
            file: options.exampleFile,
            line,
          })) ?? []);
      findings.push({
        code: "sensitive-public-key",
        severity: "warning",
        variable: name,
        message:
          "Publicly exposed variable name contains a sensitive keyword. Review required; this is not proof that a secret is exposed.",
        locations,
      });
    }
  }

  for (const skipped of options.skippedFiles) {
    if (skipped.reason === "unreadable") {
      findings.push({
        code: "unreadable-source-file",
        severity: "warning",
        message: `Supported source path could not be read: ${skipped.file}.`,
        locations: [],
      });
    }
  }

  findings.sort(compareFindings);
  const errorCount = findings.filter(
    ({ severity }) => severity === "error",
  ).length;
  const warningCount = findings.length - errorCount;
  const verifiedCount = usedVariables.filter(
    ({ name }) => documentedNames.has(name) && !ignored.has(name),
  ).length;

  return {
    tool: { name: TOOL_NAME, version: TOOL_VERSION },
    schemaVersion: SCHEMA_VERSION,
    scanRoot: ".",
    exampleFile: options.exampleFile,
    summary: {
      errorCount,
      warningCount,
      verifiedCount,
      usedCount: usedVariables.length,
      documentedCount: documentedVariables.length,
    },
    usedVariables,
    documentedVariables,
    findings,
    dynamicReferenceCount: options.dynamicReferenceCount,
    skippedFiles: options.skippedFiles,
  };
}
