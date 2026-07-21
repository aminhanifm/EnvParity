import { describe, expect, it } from "vitest";
import { extractJavaScript } from "../../src/extractors/javascript.js";

describe("extractJavaScript", () => {
  it("extracts every supported JavaScript and TypeScript form with line numbers", () => {
    const result = extractJavaScript(
      [
        "process.env.DATABASE_URL;",
        'process.env["DOUBLE_QUOTED"];',
        "process.env['SINGLE_QUOTED'];",
        "import.meta.env.VITE_API_URL;",
        'Deno.env.get("DENO_DATABASE_URL");',
      ].join("\n"),
      "src/config.ts",
    );

    expect(result.references).toEqual([
      {
        name: "DATABASE_URL",
        file: "src/config.ts",
        line: 1,
        kind: "javascript",
      },
      {
        name: "DOUBLE_QUOTED",
        file: "src/config.ts",
        line: 2,
        kind: "javascript",
      },
      {
        name: "SINGLE_QUOTED",
        file: "src/config.ts",
        line: 3,
        kind: "javascript",
      },
      {
        name: "VITE_API_URL",
        file: "src/config.ts",
        line: 4,
        kind: "javascript",
      },
      {
        name: "DENO_DATABASE_URL",
        file: "src/config.ts",
        line: 5,
        kind: "javascript",
      },
    ]);
  });

  it("counts calculated names without claiming to know them", () => {
    const result = extractJavaScript(
      [
        "process.env[name];",
        "import.meta.env[prefix + suffix];",
        "Deno.env.get(name);",
      ].join("\n"),
      "src/dynamic.mts",
    );

    expect(result.references).toEqual([]);
    expect(result.dynamicReferences).toHaveLength(3);
    expect(result.dynamicReferences.map(({ line }) => line)).toEqual([1, 2, 3]);
  });

  it("does not extract patterns from comments or strings", () => {
    const result = extractJavaScript(
      [
        "// process.env.COMMENTED",
        'const example = "process.env.IN_A_STRING";',
        "/* Deno.env.get('BLOCK_COMMENT') */",
        "process.env.REAL_VALUE;",
      ].join("\n"),
      "src/comments.jsx",
    );

    expect(result.references.map(({ name }) => name)).toEqual(["REAL_VALUE"]);
  });
});
