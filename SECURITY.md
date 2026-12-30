# Security Policy (`@daas-llc/ts-sdk`)

## Reporting a Vulnerability

Email **contact@daas.llc** with details and steps to reproduce. Do not open a public GitHub issue for security reports.

## Security Practices

- External CLI calls use argument arrays (`spawnSync` without `shell: true`).
- Releases run from protected `main` with `package-manager-cache: false` and no stored credentials via npm Trusted Publishing (OIDC) by default, with an optional `step-security/wait-for-secrets` 2FA OTP mode (`use_otp: true`).
- Weekly Dependabot updates, CodeQL scanning, and secret scanning with push protection are enabled.
