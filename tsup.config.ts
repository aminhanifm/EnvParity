import { defineConfig } from "tsup";

export default defineConfig([
  {
    entry: {
      index: "src/index.ts",
    },
    format: ["esm"],
    target: "node22",
    platform: "node",
    dts: true,
    sourcemap: true,
    clean: true,
    external: ["commander", "typescript"],
  },
  {
    entry: {
      "cli/index": "src/cli.ts",
    },
    format: ["esm"],
    target: "node22",
    platform: "node",
    dts: true,
    sourcemap: true,
    clean: false,
    external: ["commander", "typescript"],
    banner: {
      js: "#!/usr/bin/env node",
    },
  },
  {
    entry: {
      "action/index": "src/action.ts",
    },
    format: ["cjs"],
    target: "node24",
    platform: "node",
    sourcemap: false,
    clean: false,
    noExternal: [/.*/],
    outExtension: () => ({ js: ".js" }),
  },
]);
