import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { analyzeProject } from "../../src/core/analyze.js";
import { renderJson } from "../../src/reporters/json.js";

const fixtures = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../fixtures",
);

describe("project analysis", () => {
  it("passes the clean fixture with repository-relative paths", async () => {
    const root = path.join(fixtures, "clean-project");
    const report = await analyzeProject({ root });

    expect(report.summary).toMatchObject({
      errorCount: 0,
      warningCount: 0,
      verifiedCount: 3,
    });
    expect(report.scanRoot).toBe(".");
    expect(
      report.usedVariables
        .flatMap(({ references }) => references)
        .every(({ file }) => !path.isAbsolute(file)),
    ).toBe(true);
  });

  it("classifies the broken fixture deterministically without exposing values", async () => {
    const root = path.join(fixtures, "broken-project");
    const first = await analyzeProject({ root });
    const second = await analyzeProject({ root });

    expect(first).toEqual(second);
    expect(first.findings.map(({ code }) => code)).toEqual([
      "invalid-example-key",
      "missing-example-key",
      "duplicate-example-key",
      "unused-example-key",
      "unused-example-key",
      "sensitive-public-key",
      "unused-example-key",
    ]);
    expect(first.dynamicReferenceCount).toBe(1);
    const exported = renderJson(first);
    expect(exported).not.toContain("NEVER_REPORT_THIS_VALUE");
    expect(exported).not.toContain(path.resolve(root));
  });

  it("promotes unused findings in strict mode and honors ignored names", async () => {
    const report = await analyzeProject({
      root: path.join(fixtures, "broken-project"),
      strictUnused: true,
      ignore: [
        "LEGACY_API_KEY",
        "VITE_SECRET_KEY",
        "DUPLICATE_KEY",
        "DATABASE_URL",
      ],
    });

    expect(report.findings).toHaveLength(1);
    expect(report.findings[0]?.code).toBe("invalid-example-key");
    expect(report.summary.errorCount).toBe(1);
  });
});
