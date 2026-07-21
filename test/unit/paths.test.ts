import { describe, expect, it } from "vitest";
import { normalizePath, relativePath } from "../../src/core/paths.js";

describe("report paths", () => {
  it("normalizes Windows separators", () => {
    expect(normalizePath("src\\nested\\config.ts")).toBe(
      "src/nested/config.ts",
    );
  });

  it("keeps POSIX separators stable", () => {
    expect(normalizePath("src/nested/config.ts")).toBe("src/nested/config.ts");
  });

  it("uses a reproducible root marker", () => {
    expect(relativePath("/project", "/project")).toBe(".");
  });
});
