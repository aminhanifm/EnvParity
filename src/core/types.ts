export const TOOL_NAME = "EnvParity";
export const TOOL_VERSION = "0.1.0";
export const SCHEMA_VERSION = "1.0.0";

export type Severity = "error" | "warning";

export type FindingCode =
  | "missing-example-key"
  | "unused-example-key"
  | "duplicate-example-key"
  | "invalid-example-key"
  | "sensitive-public-key"
  | "unreadable-source-file";

export type ReferenceKind = "javascript" | "python";

export interface SourceLocation {
  file: string;
  line: number;
}

export interface SourceReference extends SourceLocation {
  name: string;
  kind: ReferenceKind;
}

export interface DynamicReference extends SourceLocation {
  kind: ReferenceKind;
}

export interface DocumentedVariable {
  name: string;
  lines: number[];
}

export interface UsedVariable {
  name: string;
  references: SourceReference[];
}

export interface Finding {
  code: FindingCode;
  severity: Severity;
  message: string;
  locations: SourceLocation[];
  variable?: string;
}

export type SkipReason =
  "binary" | "file-too-large" | "symbolic-link" | "unreadable";

export interface SkippedFile {
  file: string;
  reason: SkipReason;
}

export interface ReportSummary {
  errorCount: number;
  warningCount: number;
  verifiedCount: number;
  usedCount: number;
  documentedCount: number;
}

export interface EnvParityReport {
  tool: {
    name: typeof TOOL_NAME;
    version: string;
  };
  schemaVersion: string;
  scanRoot: string;
  exampleFile: string;
  summary: ReportSummary;
  usedVariables: UsedVariable[];
  documentedVariables: DocumentedVariable[];
  findings: Finding[];
  dynamicReferenceCount: number;
  skippedFiles: SkippedFile[];
}

export interface AnalyzeOptions {
  root: string;
  exampleFile?: string;
  strictUnused?: boolean;
  ignore?: readonly string[];
  maxFileSizeBytes?: number;
}

export interface ExtractionResult {
  references: SourceReference[];
  dynamicReferences: DynamicReference[];
}

export interface ParsedEnvExample {
  variables: DocumentedVariable[];
  invalidEntries: { key?: string; line: number }[];
}

export interface DiscoveryResult {
  files: string[];
  skippedFiles: SkippedFile[];
}
