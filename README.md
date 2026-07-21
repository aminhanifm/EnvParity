# EnvParity

[![CI](https://github.com/aminhanifm/EnvParity/actions/workflows/ci.yml/badge.svg)](https://github.com/aminhanifm/EnvParity/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

**[Try the interactive demo](https://aminhanifm.github.io/projects/EnvParity/)** · [View on npm](https://www.npmjs.com/package/@aminhanifm/envparity)

EnvParity is a fast, deterministic CLI and GitHub Action that detects drift between environment-variable references in source code and the variables documented in an example file.

## Why EnvParity exists

A new `DATABASE_URL` in code can quietly break every fresh setup when `.env.example` is not updated. Old entries create the opposite problem: they imply configuration that no longer matters. EnvParity turns both kinds of drift into an explicit, reviewable report without reading real secret files.

## What it checks

EnvParity reports:

- source variables missing from the example file (error);
- duplicate or invalid example-file keys (error);
- documented variables not detected in source (warning, or error with `--strict-unused`);
- sensitive-looking names with public client prefixes (review warning);
- unreadable supported source files (warning); and
- dynamic references it cannot resolve (informational count).

Findings, source references, and output arrays use deterministic ordering.

## Installation

EnvParity requires Node.js 22 or newer.

Run EnvParity without installing it:

```sh
npx @aminhanifm/envparity check
```

Or install it globally:

```sh
npm install --global @aminhanifm/envparity
envparity check
```

To use the current source checkout:

```sh
npm install
npm run build
node dist/cli/index.js check
```

## Interactive demo

The static browser lab at [aminhanifm.github.io/projects/EnvParity](https://aminhanifm.github.io/projects/EnvParity/) runs the same parser, extractors, and classification engine against one editable virtual source file and one virtual `.env.example`. It is an educational preview of the report model, not a replacement for recursive CLI or Action scans.

The lab executes entirely in the browser. It has no backend, uploads, analytics, or external API calls, and it does not retain editor contents. Run it locally with `npm run demo` or build the nested-path artifact with `npm run build:demo`.

## CLI usage

```text
envparity check [directory]

Options:
  --example <path>    Example file (default: .env.example)
  --format <format>   terminal, json, or markdown (default: terminal)
  --output <path>     Also write the report to a file
  --strict-unused     Treat documented-but-unused variables as errors
  --ignore <name>     Ignore a variable; repeat for multiple names
  --no-color          Disable terminal colors
  --help
  --version
```

Examples:

```sh
envparity check
envparity check ./apps/api --example .env.sample
envparity check --format json
envparity check --format markdown --output envparity-report.md
envparity check --strict-unused --ignore NODE_ENV --ignore CI
```

The optional output file contains the selected format. JSON uses a versioned public schema with tool and schema versions, relative paths, summary counts, used and documented variables, findings, the dynamic-reference count, and skipped files.

## GitHub Action

```yaml
name: Environment parity

on:
  pull_request:
  push:
    branches: [main]

jobs:
  envparity:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: aminhanifm/EnvParity@v1
```

Optional configuration:

```yaml
- uses: aminhanifm/EnvParity@v1
  with:
    working-directory: apps/api
    example-file: .env.sample
    strict-unused: true
    ignore: NODE_ENV,CI
```

Inputs are `working-directory`, `example-file`, `strict-unused`, and comma-separated `ignore`. Outputs are `result` (`passed` or `failed`), `error-count`, `warning-count`, and `verified-count`. The Action writes Markdown to the job summary, annotates error findings that have locations, and fails only for error-level findings. It does not post pull-request comments and needs no extra permissions.

## Example output

```text
EnvParity

× DATABASE_URL
  Used in src/database.ts:8 but missing from .env.example.

! LEGACY_API_KEY
  Documented in .env.example but not detected in source code.

! VITE_SECRET_KEY
  Publicly exposed variable name contains a sensitive keyword. Review required; this is not proof that a secret is exposed.

1 error, 2 warnings, 4 variables verified
```

## Finding definitions

| Finding               | Default level | Meaning                                                                                                  |
| --------------------- | ------------- | -------------------------------------------------------------------------------------------------------- |
| Missing example key   | Error         | A static source reference has no matching documented key.                                                |
| Duplicate example key | Error         | A valid key occurs more than once; all line numbers are retained.                                        |
| Invalid example key   | Error         | The name does not match `[A-Za-z_][A-Za-z0-9_]*`, or the declaration lacks `=`.                          |
| Unused example key    | Warning       | A documented key was not statically detected; `--strict-unused` promotes it to an error.                 |
| Sensitive public key  | Warning       | A public prefix and sensitive keyword occur in the name. This is a review prompt, not proof of exposure. |
| Unreadable source     | Warning       | A supported source path could not be read.                                                               |

## Supported patterns

JavaScript and TypeScript are parsed with the TypeScript compiler API:

```js
process.env.DATABASE_URL;
process.env["DATABASE_URL"];
process.env["DATABASE_URL"];
import.meta.env.VITE_API_URL;
Deno.env.get("DATABASE_URL");
```

Python uses a small conservative lexical extractor:

```py
os.getenv("DATABASE_URL")
os.environ.get("DATABASE_URL")
os.environ["DATABASE_URL"]
os.environ['DATABASE_URL']
```

The scanner recursively considers `.js`, `.jsx`, `.mjs`, `.cjs`, `.ts`, `.tsx`, `.mts`, `.cts`, and `.py`. It ignores `.git`, `node_modules`, `dist`, `build`, `coverage`, `.next`, `.turbo`, and `vendor`. Symlinks are never followed. Supported files over 1 MiB and files containing a NUL byte are safely skipped.

The example parser accepts blank lines, comments, an optional `export` prefix, quoted or unquoted placeholder values, and empty values. It never expands or executes content.

## Exit codes

- `0`: no error-level findings;
- `1`: one or more error-level findings;
- `2`: invalid CLI usage, a missing input, or an unexpected execution failure.

Warnings alone do not fail unless their documented strict option applies.

## Security and privacy guarantees

EnvParity scans source files locally and parses only the example/template path you explicitly select. It does not discover or read `.env`, `.env.local`, `.env.production`, or similar secret files. Values from the example file are discarded during parsing and never appear in terminal, JSON, Markdown, Action output, or annotations.

EnvParity does not execute scanned code, expand variables, make network requests, send repository content anywhere, or include analytics or telemetry. Reports contain variable names and repository-relative source locations only. See [SECURITY.md](SECURITY.md) for the threat model and vulnerability-reporting process.

## Architecture

```text
src/
  core/          discovery, comparison, classification, stable report types
  extractors/    TypeScript-AST and conservative Python extraction
  parsers/       value-discarding example-file parser
  reporters/     terminal, JSON, and Markdown renderers
  cli.ts         Commander adapter
  action.ts      @actions/core adapter
demo/            static one-file browser lab using the shared engine
test/            unit tests, integration tests, and fixtures
examples/        small passing and failing demonstration projects
dist/            bundled release artifacts
```

Core analysis is independent from both delivery interfaces and can be imported from the package root.

Runtime dependencies are intentionally limited:

- `commander` parses the CLI contract and help output;
- `typescript` provides syntax-aware JavaScript and TypeScript extraction; and
- `@actions/core` integrates the same engine with GitHub Actions.

The Action bundle includes its dependencies because Action consumers do not run `npm install`.

## Testing and development

```sh
npm install
npm run format
npm run lint
npm run typecheck
npm test
npm run test:coverage
npm run build
npm run build:demo
npm run check
```

Coverage thresholds focus on the core analysis and example parser. CI runs formatting, linting, strict type checking, tests, and builds across Node.js 22 and 24 on Ubuntu and Windows, then verifies the committed distribution bundle.

## Known limitations

- Computed names such as `process.env[name]` are counted but cannot be compared.
- Static detection is intentionally pattern-based; aliases, wrappers, destructuring, data flow, and framework-specific transforms are not resolved.
- Python extraction is conservative lexical matching, not a full Python parser.
- The browser demo checks one virtual source file; recursive filesystem discovery remains a CLI and Action feature.
- Only the documented file extensions and environment APIs are supported.
- EnvParity scans the one directory selected by the caller; it does not auto-discover monorepo packages.
- Sensitive-name warnings inspect names only. EnvParity does not validate, detect, or prove the presence of secret values.

## Roadmap

- Configuration-file support for additional ignore rules and file-size limits.
- Opt-in support for more established environment APIs and languages.
- SARIF output for richer code-scanning integrations.
- More monorepo documentation while retaining explicit scan roots.

Version 1 will not add automatic template edits, runtime validation, a plugin system, cloud scanning, or hosted services.

## Contributing and license

Issues and focused pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) and the [Code of Conduct](CODE_OF_CONDUCT.md) first. EnvParity is available under the [MIT License](LICENSE).
