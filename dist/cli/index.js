#!/usr/bin/env node
import {
  InputError,
  TOOL_VERSION,
  analyzeProject,
  renderJson,
  renderMarkdown,
  renderTerminal
} from "../chunk-JHWDHPVI.js";

// src/cli.ts
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { pathToFileURL } from "url";
import { Command, CommanderError, Option } from "commander";

// src/reporters/index.ts
function renderReport(report, format, color = true) {
  switch (format) {
    case "json":
      return renderJson(report);
    case "markdown":
      return renderMarkdown(report);
    case "terminal":
      return renderTerminal(report, color);
  }
}

// src/cli.ts
function collect(value, previous) {
  return [...previous, value];
}
async function runCli(argv, io = {
  stdout: (text) => process.stdout.write(text),
  stderr: (text) => process.stderr.write(text)
}) {
  const program = new Command();
  let resultCode = 0;
  program.name("envparity").description(
    "Detect drift between source environment variables and an example file."
  ).version(TOOL_VERSION).showHelpAfterError().exitOverride().configureOutput({ writeOut: io.stdout, writeErr: io.stderr });
  program.command("check").description("Check environment-variable parity").argument("[directory]", "directory to scan", ".").option("--example <path>", "example file", ".env.example").addOption(
    new Option("--format <format>", "report format").choices(["terminal", "json", "markdown"]).default("terminal")
  ).option("--output <path>", "also write the report to a file").option(
    "--strict-unused",
    "treat unused documented variables as errors",
    false
  ).option("--ignore <name>", "ignore a variable (repeatable)", collect, []).option("--no-color", "disable terminal colors").action(async (directory, options) => {
    const root = path.resolve(directory);
    const report = await analyzeProject({
      root,
      exampleFile: options.example,
      strictUnused: options.strictUnused,
      ignore: options.ignore
    });
    const rendered = renderReport(report, options.format, options.color);
    io.stdout(rendered);
    if (options.output) {
      const outputPath = path.resolve(options.output);
      await mkdir(path.dirname(outputPath), { recursive: true });
      await writeFile(outputPath, rendered, "utf8");
    }
    resultCode = report.summary.errorCount > 0 ? 1 : 0;
  });
  try {
    if (argv.length === 0) {
      io.stderr("EnvParity: a command is required.\n\n");
      program.outputHelp({ error: true });
      return 2;
    }
    await program.parseAsync([...argv], { from: "user" });
    return resultCode;
  } catch (error) {
    if (error instanceof CommanderError) {
      return error.exitCode === 0 ? 0 : 2;
    }
    const message = error instanceof InputError ? error.message : "Unexpected execution failure.";
    io.stderr(`EnvParity: ${message}
`);
    return 2;
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await runCli(process.argv.slice(2));
}
export {
  runCli
};
//# sourceMappingURL=index.js.map