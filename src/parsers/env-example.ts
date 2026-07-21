import type { ParsedEnvExample } from "../core/types.js";

const VALID_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;

export function parseEnvExample(content: string): ParsedEnvExample {
  const linesByName = new Map<string, number[]>();
  const invalidEntries: ParsedEnvExample["invalidEntries"] = [];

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
        key === "" ? { line: lineNumber } : { key, line: lineNumber },
      );
      continue;
    }

    const existing = linesByName.get(key) ?? [];
    existing.push(lineNumber);
    linesByName.set(key, existing);
  }

  const variables = [...linesByName]
    .map(([name, lines]) => ({ name, lines }))
    .sort((left, right) => left.name.localeCompare(right.name, "en"));

  return {
    variables,
    invalidEntries: invalidEntries.sort(
      (left, right) => left.line - right.line,
    ),
  };
}
