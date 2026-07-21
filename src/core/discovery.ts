import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import type { DiscoveryResult, SkippedFile } from "./types.js";
import { compareText, relativePath } from "./paths.js";

const SOURCE_EXTENSIONS = new Set([
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".ts",
  ".tsx",
  ".mts",
  ".cts",
  ".py",
]);

const IGNORED_DIRECTORIES = new Set([
  ".git",
  "node_modules",
  "dist",
  "build",
  "coverage",
  ".next",
  ".turbo",
  "vendor",
]);

export const DEFAULT_MAX_FILE_SIZE_BYTES = 1024 * 1024;

export async function discoverSourceFiles(
  root: string,
): Promise<DiscoveryResult> {
  const files: string[] = [];
  const skippedFiles: SkippedFile[] = [];

  async function visit(directory: string): Promise<void> {
    let entries;
    try {
      entries = await readdir(directory, { withFileTypes: true });
    } catch {
      skippedFiles.push({
        file: relativePath(root, directory),
        reason: "unreadable",
      });
      return;
    }

    entries.sort((left, right) => compareText(left.name, right.name));
    for (const entry of entries) {
      const absolutePath = path.join(directory, entry.name);
      const reportPath = relativePath(root, absolutePath);

      if (entry.isSymbolicLink()) {
        skippedFiles.push({ file: reportPath, reason: "symbolic-link" });
      } else if (entry.isDirectory()) {
        if (!IGNORED_DIRECTORIES.has(entry.name)) {
          await visit(absolutePath);
        }
      } else if (
        entry.isFile() &&
        SOURCE_EXTENSIONS.has(path.extname(entry.name).toLowerCase())
      ) {
        files.push(absolutePath);
      }
    }
  }

  await visit(root);
  return {
    files,
    skippedFiles: skippedFiles.sort((left, right) =>
      compareText(left.file, right.file),
    ),
  };
}

export async function readSourceFile(
  root: string,
  file: string,
  maxFileSizeBytes = DEFAULT_MAX_FILE_SIZE_BYTES,
): Promise<{ content?: string; skippedFile?: SkippedFile }> {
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
