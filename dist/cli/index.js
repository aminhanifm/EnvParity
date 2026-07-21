#!/usr/bin/env node

// src/cli.ts
import { mkdir, writeFile } from "fs/promises";
import path4 from "path";
import { pathToFileURL } from "url";
import { Command, CommanderError, Option } from "commander";

// src/core/analyze.ts
import { readFile as readFile2, stat as stat2 } from "fs/promises";
import path3 from "path";

// src/core/sort.ts
function compareText(left, right) {
  return left < right ? -1 : left > right ? 1 : 0;
}

// src/core/types.ts
var TOOL_NAME = "EnvParity";
var TOOL_VERSION = "0.1.0";
var SCHEMA_VERSION = "1.0.0";

// src/core/classify.ts
var PUBLIC_PREFIXES = ["VITE_", "NEXT_PUBLIC_", "REACT_APP_", "PUBLIC_"];
var SENSITIVE_KEYWORDS = [
  "SECRET",
  "PASSWORD",
  "PRIVATE",
  "TOKEN",
  "CREDENTIAL"
];
function compareLocations(left, right) {
  return compareText(left.file, right.file) || left.line - right.line;
}
function compareFindings(left, right) {
  const severityOrder = { error: 0, warning: 1 };
  return severityOrder[left.severity] - severityOrder[right.severity] || compareText(left.variable ?? "", right.variable ?? "") || compareText(left.code, right.code) || compareLocations(
    left.locations[0] ?? { file: "", line: 0 },
    right.locations[0] ?? { file: "", line: 0 }
  );
}
function isSensitivePublicName(name) {
  const upperName = name.toUpperCase();
  return PUBLIC_PREFIXES.some((prefix) => upperName.startsWith(prefix)) && SENSITIVE_KEYWORDS.some((keyword) => upperName.includes(keyword));
}
function groupReferences(references) {
  const grouped = /* @__PURE__ */ new Map();
  for (const reference of references) {
    const current = grouped.get(reference.name) ?? [];
    current.push(reference);
    grouped.set(reference.name, current);
  }
  return [...grouped].map(([name, variableReferences]) => ({
    name,
    references: variableReferences.sort(
      (left, right) => compareLocations(left, right) || compareText(left.kind, right.kind)
    )
  })).sort((left, right) => compareText(left.name, right.name));
}
function buildReport(options) {
  const ignored = new Set(options.ignore ?? []);
  const usedVariables = groupReferences(options.references);
  const documentedVariables = options.parsedExample.variables;
  const usedNames = new Set(usedVariables.map(({ name }) => name));
  const documentedNames = new Set(documentedVariables.map(({ name }) => name));
  const findings = [];
  for (const entry of options.parsedExample.invalidEntries) {
    const keyDescription = entry.key ? ` \`${entry.key}\`` : "";
    findings.push({
      code: "invalid-example-key",
      severity: "error",
      message: `Invalid environment-variable name${keyDescription}; expected [A-Za-z_][A-Za-z0-9_]*.`,
      locations: [{ file: options.exampleFile, line: entry.line }],
      ...entry.key ? { variable: entry.key } : {}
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
          line
        }))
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
        locations: used.references.map(({ file, line }) => ({ file, line }))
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
          line
        }))
      });
    }
  }
  const allNames = /* @__PURE__ */ new Set([...usedNames, ...documentedNames]);
  for (const name of [...allNames].sort(compareText)) {
    if (isSensitivePublicName(name) && !ignored.has(name)) {
      const used = usedVariables.find((candidate) => candidate.name === name);
      const documented = documentedVariables.find(
        (candidate) => candidate.name === name
      );
      const locations = used ? used.references.map(({ file, line }) => ({ file, line })) : documented?.lines.map((line) => ({
        file: options.exampleFile,
        line
      })) ?? [];
      findings.push({
        code: "sensitive-public-key",
        severity: "warning",
        variable: name,
        message: "Publicly exposed variable name contains a sensitive keyword. Review required; this is not proof that a secret is exposed.",
        locations
      });
    }
  }
  for (const skipped of options.skippedFiles) {
    if (skipped.reason === "unreadable") {
      findings.push({
        code: "unreadable-source-file",
        severity: "warning",
        message: `Supported source path could not be read: ${skipped.file}.`,
        locations: []
      });
    }
  }
  findings.sort(compareFindings);
  const errorCount = findings.filter(
    ({ severity }) => severity === "error"
  ).length;
  const warningCount = findings.length - errorCount;
  const verifiedCount = usedVariables.filter(
    ({ name }) => documentedNames.has(name) && !ignored.has(name)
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
      documentedCount: documentedVariables.length
    },
    usedVariables,
    documentedVariables,
    findings,
    dynamicReferenceCount: options.dynamicReferenceCount,
    skippedFiles: options.skippedFiles
  };
}

// src/core/discovery.ts
import { readdir, readFile, stat } from "fs/promises";
import path2 from "path";

// src/core/paths.ts
import path from "path";
function normalizePath(value) {
  return value.replaceAll("\\", "/");
}
function relativePath(root, target) {
  const relative = path.relative(root, target);
  return normalizePath(relative || ".");
}

// src/core/discovery.ts
var SOURCE_EXTENSIONS = /* @__PURE__ */ new Set([
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".ts",
  ".tsx",
  ".mts",
  ".cts",
  ".py"
]);
var IGNORED_DIRECTORIES = /* @__PURE__ */ new Set([
  ".git",
  "node_modules",
  "dist",
  "build",
  "coverage",
  ".next",
  ".turbo",
  "vendor"
]);
var DEFAULT_MAX_FILE_SIZE_BYTES = 1024 * 1024;
async function discoverSourceFiles(root) {
  const files = [];
  const skippedFiles = [];
  async function visit(directory) {
    let entries;
    try {
      entries = await readdir(directory, { withFileTypes: true });
    } catch {
      skippedFiles.push({
        file: relativePath(root, directory),
        reason: "unreadable"
      });
      return;
    }
    entries.sort((left, right) => compareText(left.name, right.name));
    for (const entry of entries) {
      const absolutePath = path2.join(directory, entry.name);
      const reportPath = relativePath(root, absolutePath);
      if (entry.isSymbolicLink()) {
        skippedFiles.push({ file: reportPath, reason: "symbolic-link" });
      } else if (entry.isDirectory()) {
        if (!IGNORED_DIRECTORIES.has(entry.name)) {
          await visit(absolutePath);
        }
      } else if (entry.isFile() && SOURCE_EXTENSIONS.has(path2.extname(entry.name).toLowerCase())) {
        files.push(absolutePath);
      }
    }
  }
  await visit(root);
  return {
    files,
    skippedFiles: skippedFiles.sort(
      (left, right) => compareText(left.file, right.file)
    )
  };
}
async function readSourceFile(root, file, maxFileSizeBytes = DEFAULT_MAX_FILE_SIZE_BYTES) {
  const reportPath = relativePath(root, file);
  try {
    const fileStat = await stat(file);
    if (fileStat.size > maxFileSizeBytes) {
      return { skippedFile: { file: reportPath, reason: "file-too-large" } };
    }
    const content = await readFile(file);
    if (content.includes(0)) {
      return { skippedFile: { file: reportPath, reason: "binary" } };
    }
    return { content: content.toString("utf8") };
  } catch {
    return { skippedFile: { file: reportPath, reason: "unreadable" } };
  }
}

// src/core/errors.ts
var InputError = class extends Error {
  constructor(message) {
    super(message);
    this.name = "InputError";
  }
};

// src/extractors/javascript.ts
import ts from "typescript";
function isIdentifier(node, name) {
  return ts.isIdentifier(node) && node.text === name;
}
function isProcessEnv(node) {
  return ts.isPropertyAccessExpression(node) && isIdentifier(node.expression, "process") && node.name.text === "env";
}
function isImportMeta(node) {
  return ts.isMetaProperty(node) && node.keywordToken === ts.SyntaxKind.ImportKeyword;
}
function isImportMetaEnv(node) {
  return ts.isPropertyAccessExpression(node) && isImportMeta(node.expression) && node.name.text === "env";
}
function isDenoEnv(node) {
  return ts.isPropertyAccessExpression(node) && isIdentifier(node.expression, "Deno") && node.name.text === "env";
}
function stringArgument(node) {
  return node && (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) ? node.text : void 0;
}
function scriptKind(file) {
  const dotIndex = file.lastIndexOf(".");
  const extension = dotIndex < 0 ? "" : file.slice(dotIndex).toLowerCase();
  switch (extension) {
    case ".js":
    case ".mjs":
    case ".cjs":
      return ts.ScriptKind.JS;
    case ".jsx":
      return ts.ScriptKind.JSX;
    case ".tsx":
      return ts.ScriptKind.TSX;
    default:
      return ts.ScriptKind.TS;
  }
}
function extractJavaScript(content, file) {
  const source = ts.createSourceFile(
    file,
    content,
    ts.ScriptTarget.Latest,
    true,
    scriptKind(file)
  );
  const references = [];
  const dynamicReferences = [];
  function location(node) {
    const { line } = source.getLineAndCharacterOfPosition(
      node.getStart(source)
    );
    return { file, line: line + 1 };
  }
  function addStatic(name, node) {
    references.push({ name, kind: "javascript", ...location(node) });
  }
  function addDynamic(node) {
    dynamicReferences.push({ kind: "javascript", ...location(node) });
  }
  function visit(node) {
    if (ts.isPropertyAccessExpression(node) && (isProcessEnv(node.expression) || isImportMetaEnv(node.expression))) {
      addStatic(node.name.text, node);
    } else if (ts.isElementAccessExpression(node) && (isProcessEnv(node.expression) || isImportMetaEnv(node.expression))) {
      const name = stringArgument(node.argumentExpression);
      if (name === void 0) {
        addDynamic(node);
      } else {
        addStatic(name, node);
      }
    } else if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && isDenoEnv(node.expression.expression) && node.expression.name.text === "get") {
      const name = stringArgument(node.arguments[0]);
      if (name === void 0) {
        addDynamic(node);
      } else {
        addStatic(name, node);
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return { references, dynamicReferences };
}

// src/extractors/python.ts
var ACCESS_PATTERN = /\b(?:(?<call>os\.(?:getenv|environ\.get))\s*\((?<callArgument>[^)\r\n]*)\)|(?<bracket>os\.environ)\s*\[(?<bracketArgument>[^\r\n]*?)\])/gu;
var SIMPLE_STRING = /^\s*(["'])(?<name>[^"'\\\r\n]*)\1\s*$/u;
function codeMask(content) {
  const mask = Array.from({ length: content.length }, () => true);
  let index = 0;
  let quote;
  while (index < content.length) {
    if (quote) {
      mask[index] = false;
      if (content.startsWith(quote, index)) {
        for (let offset = 0; offset < quote.length; offset += 1)
          mask[index + offset] = false;
        index += quote.length;
        quote = void 0;
      } else if (content[index] === "\\" && quote.length === 1) {
        mask[index + 1] = false;
        index += 2;
      } else {
        index += 1;
      }
      continue;
    }
    if (content[index] === "#") {
      while (index < content.length && content[index] !== "\n") {
        mask[index] = false;
        index += 1;
      }
      continue;
    }
    if (content.startsWith("'''", index) || content.startsWith('"""', index)) {
      quote = content.slice(index, index + 3);
      for (let offset = 0; offset < quote.length; offset += 1)
        mask[index + offset] = false;
      index += quote.length;
      continue;
    }
    if (content[index] === "'" || content[index] === '"') {
      quote = content[index];
      mask[index] = false;
      index += 1;
      continue;
    }
    index += 1;
  }
  return mask;
}
function lineAt(content, index) {
  let line = 1;
  for (let offset = 0; offset < index; offset += 1) {
    if (content.charCodeAt(offset) === 10) line += 1;
  }
  return line;
}
function extractPython(content, file) {
  const mask = codeMask(content);
  const references = [];
  const dynamicReferences = [];
  for (const match of content.matchAll(ACCESS_PATTERN)) {
    const index = match.index;
    if (!mask[index]) continue;
    const argument = match.groups?.callArgument ?? match.groups?.bracketArgument ?? "";
    const literal = SIMPLE_STRING.exec(argument);
    const line = lineAt(content, index);
    if (literal?.groups?.name !== void 0) {
      references.push({
        name: literal.groups.name,
        file,
        line,
        kind: "python"
      });
    } else {
      dynamicReferences.push({ file, line, kind: "python" });
    }
  }
  return { references, dynamicReferences };
}

// src/parsers/env-example.ts
var VALID_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;
function parseEnvExample(content) {
  const linesByName = /* @__PURE__ */ new Map();
  const invalidEntries = [];
  for (const [index, originalLine] of content.split(/\r?\n/u).entries()) {
    let line = originalLine.trim();
    const lineNumber = index + 1;
    if (line === "" || line.startsWith("#")) {
      continue;
    }
    if (/^export\s+/u.test(line)) {
      line = line.replace(/^export\s+/u, "");
    }
    const equalsIndex = line.indexOf("=");
    if (equalsIndex < 0) {
      invalidEntries.push({ line: lineNumber });
      continue;
    }
    const key = line.slice(0, equalsIndex).trim();
    if (!VALID_NAME.test(key)) {
      invalidEntries.push(
        key === "" ? { line: lineNumber } : { key, line: lineNumber }
      );
      continue;
    }
    const existing = linesByName.get(key) ?? [];
    existing.push(lineNumber);
    linesByName.set(key, existing);
  }
  const variables = [...linesByName].map(([name, lines]) => ({ name, lines })).sort((left, right) => left.name.localeCompare(right.name, "en"));
  return {
    variables,
    invalidEntries: invalidEntries.sort(
      (left, right) => left.line - right.line
    )
  };
}

// src/core/analyze.ts
async function analyzeProject(options) {
  const root = path3.resolve(options.root);
  const examplePath = path3.resolve(root, options.exampleFile ?? ".env.example");
  try {
    const rootStat = await stat2(root);
    if (!rootStat.isDirectory()) throw new Error("not a directory");
  } catch {
    throw new InputError(
      "The selected scan directory does not exist or is not readable."
    );
  }
  let exampleContent;
  try {
    const exampleStat = await stat2(examplePath);
    if (!exampleStat.isFile()) throw new Error("not a file");
    exampleContent = await readFile2(examplePath, "utf8");
  } catch {
    throw new InputError(
      "The selected example file does not exist or is not readable."
    );
  }
  const parsed = parseEnvExample(exampleContent);
  const discovery = await discoverSourceFiles(root);
  const references = [];
  let dynamicReferenceCount = 0;
  const skippedFiles = [...discovery.skippedFiles];
  for (const file of discovery.files) {
    const readResult = await readSourceFile(
      root,
      file,
      options.maxFileSizeBytes
    );
    if (readResult.skippedFile) {
      skippedFiles.push(readResult.skippedFile);
      continue;
    }
    const reportFile = relativePath(root, file);
    const result = path3.extname(file).toLowerCase() === ".py" ? extractPython(readResult.content ?? "", reportFile) : extractJavaScript(readResult.content ?? "", reportFile);
    references.push(...result.references);
    dynamicReferenceCount += result.dynamicReferences.length;
  }
  skippedFiles.sort((left, right) => compareText(left.file, right.file));
  const reportExamplePath = relativePath(root, examplePath);
  return buildReport({
    exampleFile: reportExamplePath,
    parsedExample: parsed,
    references,
    dynamicReferenceCount,
    skippedFiles,
    strictUnused: options.strictUnused ?? false,
    ignore: options.ignore ?? []
  });
}

// src/reporters/json.ts
function renderJson(report) {
  return `${JSON.stringify(report, void 0, 2)}
`;
}

// src/reporters/markdown.ts
function escapeCell(value) {
  return value.replaceAll("|", "\\|").replaceAll("\n", " ");
}
function renderMarkdown(report) {
  const { errorCount, warningCount, verifiedCount } = report.summary;
  const lines = [
    "# EnvParity",
    "",
    `**${String(errorCount)} error${errorCount === 1 ? "" : "s"} \xB7 ${String(warningCount)} warning${warningCount === 1 ? "" : "s"} \xB7 ${String(verifiedCount)} variable${verifiedCount === 1 ? "" : "s"} verified**`,
    ""
  ];
  if (report.findings.length === 0) {
    lines.push("\u2705 No parity problems detected.", "");
  } else {
    lines.push("| Level | Variable | Finding |", "| --- | --- | --- |");
    for (const finding of report.findings) {
      const icon = finding.severity === "error" ? "\u274C Error" : "\u26A0\uFE0F Warning";
      lines.push(
        `| ${icon} | ${escapeCell(finding.variable ?? "\u2014")} | ${escapeCell(finding.message)} |`
      );
    }
    lines.push("");
  }
  if (report.dynamicReferenceCount > 0) {
    lines.push(
      "## Informational",
      "",
      `- ${String(report.dynamicReferenceCount)} dynamic reference${report.dynamicReferenceCount === 1 ? " was" : "s were"} not classified because the variable name could not be resolved statically.`,
      ""
    );
  }
  if (report.skippedFiles.length > 0) {
    lines.push("## Skipped files", "", "| File | Reason |", "| --- | --- |");
    for (const skipped of report.skippedFiles) {
      lines.push(`| ${escapeCell(skipped.file)} | ${skipped.reason} |`);
    }
    lines.push("");
  }
  return `${lines.join("\n")}
`;
}

// src/reporters/terminal.ts
var ANSI = {
  red: "\x1B[31m",
  yellow: "\x1B[33m",
  green: "\x1B[32m",
  bold: "\x1B[1m",
  reset: "\x1B[0m"
};
function plural(count, singular) {
  return `${String(count)} ${singular}${count === 1 ? "" : "s"}`;
}
function symbol(severity) {
  return severity === "error" ? "\xD7" : "!";
}
function renderTerminal(report, color = true) {
  const paint = (value, code) => color ? `${code}${value}${ANSI.reset}` : value;
  const lines = [paint("EnvParity", ANSI.bold), ""];
  if (report.findings.length === 0) {
    lines.push(paint("\u2713 No parity problems detected", ANSI.green), "");
  } else {
    for (const finding of report.findings) {
      const marker = symbol(finding.severity);
      const markerColor = finding.severity === "error" ? ANSI.red : ANSI.yellow;
      const label = finding.variable ?? finding.code;
      lines.push(
        `${paint(marker, markerColor)} ${label}`,
        `  ${finding.message}`,
        ""
      );
    }
  }
  if (report.dynamicReferenceCount > 0) {
    lines.push(
      `i ${plural(report.dynamicReferenceCount, "dynamic reference")} not classified`,
      "  Dynamic names cannot be resolved statically.",
      ""
    );
  }
  const nonUnreadableSkipped = report.skippedFiles.filter(
    ({ reason }) => reason !== "unreadable"
  );
  if (nonUnreadableSkipped.length > 0) {
    lines.push(
      `i ${plural(nonUnreadableSkipped.length, "file")} safely skipped`,
      ""
    );
  }
  const { errorCount, warningCount, verifiedCount } = report.summary;
  lines.push(
    `${plural(errorCount, "error")}, ${plural(warningCount, "warning")}, ${plural(verifiedCount, "variable")} verified`
  );
  return `${lines.join("\n")}
`;
}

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
    const root = path4.resolve(directory);
    const report = await analyzeProject({
      root,
      exampleFile: options.example,
      strictUnused: options.strictUnused,
      ignore: options.ignore
    });
    const rendered = renderReport(report, options.format, options.color);
    io.stdout(rendered);
    if (options.output) {
      const outputPath = path4.resolve(options.output);
      await mkdir(path4.dirname(outputPath), { recursive: true });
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