# Security Policy (`@daas-llc/ts-sdk`)

## Reporting a Vulnerability

Email **contact@daas.llc** with details and steps to reproduce. Do not open a public GitHub issue for security reports.

## Security Practices

- External CLI calls use argument arrays (`spawnSync` without `shell: true`).
- Releases run from protected `main` with `package-manager-cache: false`: staged keyless via npm Trusted Publishing (OIDC, `npm stage publish`), then approved with 2FA OTP via `step-security/wait-for-secrets` (`npm stage approve --otp`).
- Weekly Dependabot updates, CodeQL scanning, and secret scanning with push protection are enabled.
