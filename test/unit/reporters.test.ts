import { describe, expect, it } from "vitest";
import type { EnvParityReport } from "../../src/core/types.js";
import { renderJson } from "../../src/reporters/json.js";
import { renderMarkdown } from "../../src/reporters/markdown.js";
import { renderTerminal } from "../../src/reporters/terminal.js";

const report: EnvParityReport = {
  tool: { name: "EnvParity", version: "0.1.0" },
  schemaVersion: "1.0.0",
  scanRoot: ".",
  exampleFile: ".env.example",
  summary: {
    errorCount: 1,
    warningCount: 1,
    verifiedCount: 2,
    usedCount: 3,
    documentedCount: 3,
  },
  usedVariables: [
    {
      name: "DATABASE_URL",
      references: [
        {
          name: "DATABASE_URL",
          file: "src/db.ts",
          line: 8,
          kind: "javascript",
        },
      ],
    },
  ],
  documentedVariables: [{ name: "LEGACY_KEY", lines: [2] }],
  findings: [
    {
      code: "missing-example-key",
      severity: "error",
      variable: "DATABASE_URL",
      message: "Used in src/db.ts:8 but missing from .env.example.",
      locations: [{ file: "src/db.ts", line: 8 }],
    },
    {
      code: "unused-example-key",
      severity: "warning",
      variable: "LEGACY_KEY",
      message: "Documented in .env.example but not detected in source code.",
      locations: [{ file: ".env.example", line: 2 }],
    },
  ],
  dynamicReferenceCount: 1,
  skippedFiles: [{ file: "src/huge.ts", reason: "file-too-large" }],
};

describe("reporters", () => {
  it("renders readable terminal output with optional color", () => {
    const plain = renderTerminal(report, false);
    expect(plain).toContain("× DATABASE_URL");
    expect(plain).toContain("1 error, 1 warning, 2 variables verified");
    expect(plain).not.toContain("\u001B[");
    expect(renderTerminal(report, true)).toContain("\u001B[31m");
  });

  it("renders the stable JSON schema", () => {
    const parsed = JSON.parse(renderJson(report)) as EnvParityReport;
    expect(parsed.schemaVersion).toBe("1.0.0");
    expect(parsed.findings[0]?.variable).toBe("DATABASE_URL");
  });

  it("renders Markdown findings and informational sections", () => {
    const markdown = renderMarkdown(report);
    expect(markdown).toContain("# EnvParity");
    expect(markdown).toContain("| ❌ Error | DATABASE_URL |");
    expect(markdown).toContain("## Skipped files");
  });
});
