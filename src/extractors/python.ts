import type { ExtractionResult, SourceReference } from "../core/types.js";

const ACCESS_PATTERN =
  /\b(?:(?<call>os\.(?:getenv|environ\.get))\s*\((?<callArgument>[^)\r\n]*)\)|(?<bracket>os\.environ)\s*\[(?<bracketArgument>[^\r\n]*?)\])/gu;
const SIMPLE_STRING = /^\s*(["'])(?<name>[^"'\\\r\n]*)\1\s*$/u;

function codeMask(content: string): boolean[] {
  const mask = Array.from({ length: content.length }, () => true);
  let index = 0;
  let quote: "'" | '"' | "'''" | '"""' | undefined;

  while (index < content.length) {
    if (quote) {
      mask[index] = false;
      if (content.startsWith(quote, index)) {
        for (let offset = 0; offset < quote.length; offset += 1)
          mask[index + offset] = false;
        index += quote.length;
        quote = undefined;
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
      quote = content.slice(index, index + 3) as "'''" | '"""';
      for (let offset = 0; offset < quote.length; offset += 1)
        mask[index + offset] = false;
      index += quote.length;
      continue;
    }

    if (content[index] === "'" || content[index] === '"') {
      quote = content[index] as "'" | '"';
      mask[index] = false;
      index += 1;
      continue;
    }

    index += 1;
  }

  return mask;
}

function lineAt(content: string, index: number): number {
  let line = 1;
  for (let offset = 0; offset < index; offset += 1) {
    if (content.charCodeAt(offset) === 10) line += 1;
  }
  return line;
}

export function extractPython(content: string, file: string): ExtractionResult {
  const mask = codeMask(content);
  const references: SourceReference[] = [];
  const dynamicReferences: ExtractionResult["dynamicReferences"] = [];

  for (const match of content.matchAll(ACCESS_PATTERN)) {
    const index = match.index;
    if (!mask[index]) continue;

    const argument =
      match.groups?.callArgument ?? match.groups?.bracketArgument ?? "";
    const literal = SIMPLE_STRING.exec(argument);
    const line = lineAt(content, index);

    if (literal?.groups?.name !== undefined) {
      references.push({
        name: literal.groups.name,
        file,
        line,
        kind: "python",
      });
    } else {
      dynamicReferences.push({ file, line, kind: "python" });
    }
  }

  return { references, dynamicReferences };
}
