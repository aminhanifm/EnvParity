import { describe, expect, it } from "vitest";
import { parseEnvExample } from "../../src/parsers/env-example.js";

describe("parseEnvExample", () => {
  it("accepts documented syntax without retaining values", () => {
    const result = parseEnvExample(
      [
        "# service configuration",
        "DATABASE_URL=do-not-retain-this",
        "PORT=3000",
        "export API_URL=https://example.invalid",
        'OPTIONAL_VALUE=""',
        "",
      ].join("\n"),
    );

    expect(result.variables).toEqual([
      { name: "API_URL", lines: [4] },
      { name: "DATABASE_URL", lines: [2] },
      { name: "OPTIONAL_VALUE", lines: [5] },
      { name: "PORT", lines: [3] },
    ]);
    expect(JSON.stringify(result)).not.toContain("do-not-retain-this");
    expect(JSON.stringify(result)).not.toContain("example.invalid");
  });

  it("reports duplicates and invalid declarations by line", () => {
    const result = parseEnvExample(
      [
        "VALID=",
        "VALID=again",
        "BAD-NAME=value",
        "9INVALID=x",
        "NO_EQUALS",
      ].join("\n"),
    );

    expect(result.variables).toEqual([{ name: "VALID", lines: [1, 2] }]);
    expect(result.invalidEntries).toEqual([
      { key: "BAD-NAME", line: 3 },
      { key: "9INVALID", line: 4 },
      { line: 5 },
    ]);
  });
});
