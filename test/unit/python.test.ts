import { describe, expect, it } from "vitest";
import { extractPython } from "../../src/extractors/python.js";

describe("extractPython", () => {
  it("extracts every supported Python form", () => {
    const result = extractPython(
      [
        'os.getenv("DATABASE_URL")',
        "os.environ.get('CACHE_URL')",
        'os.environ["API_TOKEN"]',
        "os.environ['PORT']",
      ].join("\n"),
      "app/settings.py",
    );

    expect(result.references).toEqual([
      {
        name: "DATABASE_URL",
        file: "app/settings.py",
        line: 1,
        kind: "python",
      },
      { name: "CACHE_URL", file: "app/settings.py", line: 2, kind: "python" },
      { name: "API_TOKEN", file: "app/settings.py", line: 3, kind: "python" },
      { name: "PORT", file: "app/settings.py", line: 4, kind: "python" },
    ]);
  });

  it("counts dynamic Python references and ignores comments and strings", () => {
    const result = extractPython(
      [
        "os.getenv(name)",
        "os.environ.get(prefix + suffix)",
        "os.environ[key]",
        "# os.getenv('COMMENTED')",
        "example = \"os.getenv('STRING_VALUE')\"",
        "'''os.environ['DOCSTRING']'''",
      ].join("\n"),
      "settings.py",
    );

    expect(result.references).toEqual([]);
    expect(result.dynamicReferences).toHaveLength(3);
  });
});
