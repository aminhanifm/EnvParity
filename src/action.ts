import path from "node:path";
import * as core from "@actions/core";
import { analyzeProject } from "./core/analyze.js";
import { normalizePath } from "./core/paths.js";
import { renderMarkdown } from "./reporters/markdown.js";

export async function runAction(): Promise<void> {
  try {
    const workspace = process.env.GITHUB_WORKSPACE ?? process.cwd();
    const workingDirectory = core.getInput("working-directory") || ".";
    const exampleFile = core.getInput("example-file") || ".env.example";
    const strictUnused = core.getBooleanInput("strict-unused");
    const ignore = core
      .getInput("ignore")
      .split(",")
      .map((name) => name.trim())
      .filter(Boolean);
    const root = path.resolve(workspace, workingDirectory);
    const report = await analyzeProject({
      root,
      exampleFile,
      strictUnused,
      ignore,
    });

    await core.summary.addRaw(renderMarkdown(report)).write();
    core.setOutput(
      "result",
      report.summary.errorCount > 0 ? "failed" : "passed",
    );
    core.setOutput("error-count", report.summary.errorCount);
    core.setOutput("warning-count", report.summary.warningCount);
    core.setOutput("verified-count", report.summary.verifiedCount);

    for (const finding of report.findings.filter(
      ({ severity }) => severity === "error",
    )) {
      const location = finding.locations[0];
      if (location) {
        core.error(finding.message, {
          title: finding.variable
            ? `EnvParity: ${finding.variable}`
            : "EnvParity",
          file: normalizePath(path.join(workingDirectory, location.file)),
          startLine: location.line,
        });
      }
    }

    if (report.summary.errorCount > 0) {
      core.setFailed(
        `EnvParity found ${String(report.summary.errorCount)} error${report.summary.errorCount === 1 ? "" : "s"}.`,
      );
    }
  } catch (error) {
    core.setFailed(
      error instanceof Error ? error.message : "EnvParity failed unexpectedly.",
    );
  }
}

void runAction();
