import ts from "typescript";
import type { ExtractionResult, SourceReference } from "../core/types.js";

function isIdentifier(node: ts.Node, name: string): node is ts.Identifier {
  return ts.isIdentifier(node) && node.text === name;
}

function isProcessEnv(node: ts.Node): boolean {
  return (
    ts.isPropertyAccessExpression(node) &&
    isIdentifier(node.expression, "process") &&
    node.name.text === "env"
  );
}

function isImportMeta(node: ts.Node): boolean {
  return (
    ts.isMetaProperty(node) && node.keywordToken === ts.SyntaxKind.ImportKeyword
  );
}

function isImportMetaEnv(node: ts.Node): boolean {
  return (
    ts.isPropertyAccessExpression(node) &&
    isImportMeta(node.expression) &&
    node.name.text === "env"
  );
}

function isDenoEnv(node: ts.Node): boolean {
  return (
    ts.isPropertyAccessExpression(node) &&
    isIdentifier(node.expression, "Deno") &&
    node.name.text === "env"
  );
}

function stringArgument(node: ts.Expression | undefined): string | undefined {
  return node &&
    (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))
    ? node.text
    : undefined;
}

function scriptKind(file: string): ts.ScriptKind {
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

export function extractJavaScript(
  content: string,
  file: string,
): ExtractionResult {
  const source = ts.createSourceFile(
    file,
    content,
    ts.ScriptTarget.Latest,
    true,
    scriptKind(file),
  );
  const references: SourceReference[] = [];
  const dynamicReferences: ExtractionResult["dynamicReferences"] = [];

  function location(node: ts.Node): { file: string; line: number } {
    const { line } = source.getLineAndCharacterOfPosition(
      node.getStart(source),
    );
    return { file, line: line + 1 };
  }

  function addStatic(name: string, node: ts.Node): void {
    references.push({ name, kind: "javascript", ...location(node) });
  }

  function addDynamic(node: ts.Node): void {
    dynamicReferences.push({ kind: "javascript", ...location(node) });
  }

  function visit(node: ts.Node): void {
    if (
      ts.isPropertyAccessExpression(node) &&
      (isProcessEnv(node.expression) || isImportMetaEnv(node.expression))
    ) {
      addStatic(node.name.text, node);
    } else if (
      ts.isElementAccessExpression(node) &&
      (isProcessEnv(node.expression) || isImportMetaEnv(node.expression))
    ) {
      const name = stringArgument(node.argumentExpression);
      if (name === undefined) {
        addDynamic(node);
      } else {
        addStatic(name, node);
      }
    } else if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      isDenoEnv(node.expression.expression) &&
      node.expression.name.text === "get"
    ) {
      const name = stringArgument(node.arguments[0]);
      if (name === undefined) {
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
