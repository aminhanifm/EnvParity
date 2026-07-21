import path from "node:path";
export { compareText } from "./sort.js";

export function normalizePath(value: string): string {
  return value.replaceAll("\\", "/");
}

export function relativePath(root: string, target: string): string {
  const relative = path.relative(root, target);
  return normalizePath(relative || ".");
}
