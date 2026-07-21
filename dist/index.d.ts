declare const TOOL_NAME = "EnvParity";
declare const TOOL_VERSION = "0.1.0";
declare const SCHEMA_VERSION = "1.0.0";
type Severity = "error" | "warning";
type FindingCode = "missing-example-key" | "unused-example-key" | "duplicate-example-key" | "invalid-example-key" | "sensitive-public-key" | "unreadable-source-file";
type ReferenceKind = "javascript" | "python";
interface SourceLocation {
    file: string;
    line: number;
}
interface SourceReference extends SourceLocation {
    name: string;
    kind: ReferenceKind;
}
interface DocumentedVariable {
    name: string;
    lines: number[];
}
interface UsedVariable {
    name: string;
    references: SourceReference[];
}
interface Finding {
    code: FindingCode;
    severity: Severity;
    message: string;
    locations: SourceLocation[];
    variable?: string;
}
type SkipReason = "binary" | "file-too-large" | "symbolic-link" | "unreadable";
interface SkippedFile {
    file: string;
    reason: SkipReason;
}
interface ReportSummary {
    errorCount: number;
    warningCount: number;
    verifiedCount: number;
    usedCount: number;
    documentedCount: number;
}
interface EnvParityReport {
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
interface AnalyzeOptions {
    root: string;
    exampleFile?: string;
    strictUnused?: boolean;
    ignore?: readonly string[];
    maxFileSizeBytes?: number;
}
interface ParsedEnvExample {
    variables: DocumentedVariable[];
    invalidEntries: {
        key?: string;
        line: number;
    }[];
}

declare function analyzeProject(options: AnalyzeOptions): Promise<EnvParityReport>;

interface AnalyzeTextOptions {
    exampleContent: string;
    sourceContent: string;
    sourceFile?: string;
    strictUnused?: boolean;
    ignore?: readonly string[];
}
declare function analyzeText(options: AnalyzeTextOptions): EnvParityReport;

interface BuildReportOptions {
    exampleFile: string;
    parsedExample: ParsedEnvExample;
    references: SourceReference[];
    dynamicReferenceCount: number;
    skippedFiles: SkippedFile[];
    strictUnused?: boolean;
    ignore?: readonly string[];
}
declare function buildReport(options: BuildReportOptions): EnvParityReport;

declare class InputError extends Error {
    constructor(message: string);
}

declare function compareText(left: string, right: string): number;

declare function normalizePath(value: string): string;
declare function relativePath(root: string, target: string): string;

declare function parseEnvExample(content: string): ParsedEnvExample;

declare function renderJson(report: EnvParityReport): string;

declare function renderMarkdown(report: EnvParityReport): string;

declare function renderTerminal(report: EnvParityReport, color?: boolean): string;

export { type AnalyzeOptions, type AnalyzeTextOptions, type BuildReportOptions, type EnvParityReport, type Finding, type FindingCode, InputError, SCHEMA_VERSION, type SourceReference, TOOL_NAME, TOOL_VERSION, analyzeProject, analyzeText, buildReport, compareText, normalizePath, parseEnvExample, relativePath, renderJson, renderMarkdown, renderTerminal };
