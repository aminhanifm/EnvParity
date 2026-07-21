import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { Command, CommanderError, Option } from "commander";
import { analyzeProject } from "./core/analyze.js";
import { InputError } from "./core/errors.js";
import { TOOL_VERSION } from "./core/types.js";
import { renderReport, type ReportFormat } from "./reporters/index.js";

export interface CliIo {
  stdout: (text: string) => void;
  stderr: (text: string) => void;
}

interface CheckCommandOptions {
  example: string;
  format: ReportFormat;
  output?: string;
  strictUnused: boolean;
  ignore: string[];
  color: boolean;
}

function collect(value: string, previous: string[]): string[] {
  return [...previous, value];
}

export async function runCli(
  argv: readonly string[],
  io: CliIo = {
    stdout: (text) => process.stdout.write(text),
    stderr: (text) => process.stderr.write(text),
  },
): Promise<number> {
  const program = new Command();
  let resultCode = 0;

  program
    .name("envparity")
    .description(
      "Detect drift between source environment variables and an example file.",
    )
    .version(TOOL_VERSION)
    .showHelpAfterError()
    .exitOverride()
    .configureOutput({ writeOut: io.stdout, writeErr: io.stderr });

  program
    .command("check")
    .description("Check environment-variable parity")
    .argument("[directory]", "directory to scan", ".")
    .option("--example <path>", "example file", ".env.example")
    .addOption(
      new Option("--format <format>", "report format")
        .choices(["terminal", "json", "markdown"])
        .default("terminal"),
    )
    .option("--output <path>", "also write the report to a file")
    .option(
      "--strict-unused",
      "treat unused documented variables as errors",
      false,
    )
    .option("--ignore <name>", "ignore a variable (repeatable)", collect, [])
    .option("--no-color", "disable terminal colors")
    .action(async (directory: string, options: CheckCommandOptions) => {
      const root = path.resolve(directory);
      const report = await analyzeProject({
        root,
        exampleFile: options.example,
        strictUnused: options.strictUnused,
        ignore: options.ignore,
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

    const message =
      error instanceof InputError
        ? error.message
        : "Unexpected execution failure.";
    io.stderr(`EnvParity: ${message}\n`);
    return 2;
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  process.exitCode = await runCli(process.argv.slice(2));
}
