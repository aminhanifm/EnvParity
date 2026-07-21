import { cp, mkdtemp } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { runCli } from "../../src/cli.js";

const fixtures = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../fixtures",
);

async function invoke(
  args: string[],
): Promise<{ code: number; stdout: string; stderr: string }> {
  let stdout = "";
  let stderr = "";
  const code = await runCli(args, {
    stdout: (text) => {
      stdout += text;
    },
    stderr: (text) => {
      stderr += text;
    },
  });
  return { code, stdout, stderr };
}

describe("CLI", () => {
  it("returns exit code 0 for a clean project", async () => {
    const result = await invoke([
      "check",
      path.join(fixtures, "clean-project"),
      "--no-color",
    ]);
    expect(result.code).toBe(0);
    expect(result.stdout).toContain(
      "0 errors, 0 warnings, 3 variables verified",
    );
  });

  it("returns exit code 1 for findings and supports repeated ignores", async () => {
    const result = await invoke([
      "check",
      path.join(fixtures, "broken-project"),
      "--ignore",
      "DATABASE_URL",
      "--ignore",
      "LEGACY_API_KEY",
      "--ignore",
      "VITE_SECRET_KEY",
      "--ignore",
      "DUPLICATE_KEY",
      "--no-color",
    ]);
    expect(result.code).toBe(1);
    expect(result.stdout).toContain("BAD-NAME");
    expect(result.stdout).not.toContain("DATABASE_URL");
  });

  it("returns exit code 2 for invalid options and missing input files", async () => {
    const badOption = await invoke(["check", "--format", "xml"]);
    expect(badOption.code).toBe(2);
    const missing = await invoke([
      "check",
      path.join(fixtures, "missing-project"),
    ]);
    expect(missing.code).toBe(2);
    expect(missing.stderr).toContain("does not exist");
  });

  it("works with paths containing spaces and emits JSON", async () => {
    const temporaryRoot = await mkdtemp(path.join(os.tmpdir(), "env parity "));
    const project = path.join(temporaryRoot, "clean project");
    await cp(path.join(fixtures, "clean-project"), project, {
      recursive: true,
    });
    const result = await invoke(["check", project, "--format", "json"]);
    expect(result.code).toBe(0);
    expect(JSON.parse(result.stdout)).toMatchObject({
      scanRoot: ".",
      exampleFile: ".env.example",
    });
  });

  it("strict-unused changes warnings into failing errors", async () => {
    const result = await invoke([
      "check",
      path.join(fixtures, "broken-project"),
      "--strict-unused",
      "--format",
      "json",
    ]);
    const report = JSON.parse(result.stdout) as {
      findings: { code: string; severity: string }[];
    };
    expect(result.code).toBe(1);
    expect(
      report.findings
        .filter(({ code }) => code === "unused-example-key")
        .every(({ severity }) => severity === "error"),
    ).toBe(true);
  });
});
