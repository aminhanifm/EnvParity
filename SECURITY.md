# Security Policy

## Supported versions

Security fixes are provided for the latest released version of EnvParity.

## Privacy and threat model

EnvParity is designed to answer a narrow question without handling secret values:

- It reads supported source-code files under the explicitly selected scan root.
- It reads only the explicitly selected example/template file.
- It never searches for or parses real secret files such as `.env`, `.env.local`, or `.env.production`.
- It discards everything after the first `=` in an example declaration.
- It never executes source or template content, evaluates variable expansion, or imports scanned modules.
- It never follows symlinks, including symlinks that remain inside the scan root.
- It never sends repository content over the network and contains no telemetry, analytics, or tracking.
- Reports contain variable names, line numbers, and repository-relative paths only.

The optional static browser demo processes its two virtual editor inputs in the current browser tab. It has no backend, upload path, telemetry, persistence, or external API calls. It does not have access to the visitor's filesystem or real environment files.

Example files should still contain placeholders rather than real credentials. EnvParity prevents their values from reaching reports, but a committed credential remains a repository-level incident and should be revoked.

The sensitive-public-variable check examines names only. A warning is a prompt for human review and is not evidence that a secret value is exposed.

## Reporting a vulnerability

Do not open a public issue for a vulnerability. Use GitHub's private security advisory feature for `aminhanifm/EnvParity` and include:

- the affected version;
- reproduction steps or a minimal fixture;
- expected and observed behavior; and
- the potential effect on confidentiality, integrity, or availability.

You should receive an acknowledgement within seven days. Please allow time for triage and a coordinated fix before public disclosure.
