# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in `@daas-llc/ts-sdk`, please email **contact@daas.llc** with details and steps to reproduce. Please do not open a public GitHub issue for security reports.

## Security Practices

- All child process executions use argument arrays (`spawnSync` without `shell: true`).
- Releases are built and published from protected `main` via GitHub Actions with npm provenance enabled.
