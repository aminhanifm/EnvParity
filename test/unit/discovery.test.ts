import { mkdtemp, mkdir, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  discoverSourceFiles,
  readSourceFile,
} from "../../src/core/discovery.js";

describe("source discovery", () => {
  it("finds supported files, ignores generated directories, and does not follow symlinks", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "envparity-discovery-"));
    await mkdir(path.join(root, "src"));
    await mkdir(path.join(root, "node_modules"));
    await writeFile(path.join(root, "src", "config.ts"), "process.env.PORT");
    await writeFile(path.join(root, "src", "notes.txt"), "process.env.NOPE");
    await writeFile(
      path.join(root, "node_modules", "dep.js"),
      "process.env.DEP",
    );
    await symlink(
      path.join(root, "src"),
      path.join(root, "linked-src"),
      "junction",
    );

    const result = await discoverSourceFiles(root);
    expect(result.files).toEqual([path.join(root, "src", "config.ts")]);
    expect(result.skippedFiles).toEqual([
      { file: "linked-src", reason: "symbolic-link" },
    ]);
  });

  it("safely skips large and binary source files", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "envparity-read-"));
    const large = path.join(root, "large.ts");
    const binary = path.join(root, "binary.js");
    await writeFile(large, "12345");
    await writeFile(binary, Buffer.from([0, 1, 2]));

    await expect(readSourceFile(root, large, 4)).resolves.toEqual({
      skippedFile: { file: "large.ts", reason: "file-too-large" },
    });
    await expect(readSourceFile(root, binary)).resolves.toEqual({
      skippedFile: { file: "binary.js", reason: "binary" },
    });
  });
});
