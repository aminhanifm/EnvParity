import { copyFile, mkdir } from "node:fs/promises";
import { URL } from "node:url";

const source = new URL("../src/action-package.json", import.meta.url);
const targetDirectory = new URL("../dist/action/", import.meta.url);
const target = new URL("package.json", targetDirectory);

await mkdir(targetDirectory, { recursive: true });
await copyFile(source, target);
