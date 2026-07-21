# Contributing to EnvParity

Thank you for helping keep EnvParity focused and reliable.

## Before opening a change

Search existing issues first. For behavior changes, open an issue that describes the source pattern, expected classification, security implications, and representative input. Small documentation and test corrections can go directly to a pull request.

Version 1 intentionally excludes hosted services, automatic `.env.example` modification, secret-value analysis, arbitrary plugin APIs, and broad language support.

## Development setup

EnvParity requires Node.js 22 or newer.

```sh
npm install
npm run check
npm run test:coverage
```

Add tests for every behavior change. Extractors should remain conservative, deterministic, and free from source execution. Parser changes must prove that placeholder values cannot reach reports. Use repository-relative, forward-slash paths in assertions.

## Pull requests

- Keep one focused purpose per pull request.
- Update README and CHANGELOG when public behavior changes.
- Add or update fixtures when integration behavior changes.
- Run `npm run format` before committing.
- Ensure `npm run check` and `npm run test:coverage` pass.
- Rebuild and commit `dist/` when source affecting the Action changes.

By participating, you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md). Contributions are licensed under the repository's MIT License.
