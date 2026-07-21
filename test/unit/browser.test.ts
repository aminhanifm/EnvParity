import { describe, expect, it } from "vitest";
import { analyzeText } from "../../src/browser.js";

describe("analyzeText", () => {
  it("uses the shared engine for a browser-safe virtual TypeScript project", () => {
    const report = analyzeText({
      exampleContent:
        "VITE_API_URL=placeholder\nLEGACY_KEY=private-placeholder",
      sourceContent: [
        "import.meta.env.VITE_API_URL;",
        "process.env.DATABASE_URL;",
        "process.env[dynamicName];",
      ].join("\n"),
      sourceFile: "src/config.ts",
    });

    expect(report.summary).toMatchObject({
      errorCount: 1,
      warningCount: 1,
      verifiedCount: 1,
    });
    expect(report.dynamicReferenceCount).toBe(1);
    expect(JSON.stringify(report)).not.toContain("private-placeholder");
  });

  it("supports Python input and strict-unused mode", () => {
    const report = analyzeText({
      exampleContent: "DATABASE_URL=\nOLD_KEY=",
      sourceContent: 'os.getenv("DATABASE_URL")',
      sourceFile: "settings.py",
      strictUnused: true,
    });

    expect(report.summary.errorCount).toBe(1);
    expect(report.findings[0]).toMatchObject({
      code: "unused-example-key",
      severity: "error",
      variable: "OLD_KEY",
    });
  });
});
