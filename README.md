# `@daas-llc/ts-sdk`

Opinionated TypeScript & Node.js dev-toolchain and CI/CD SDK by **DaaS LLC** (`https://daas.llc`).

Bundles **Biome** (lint + format), **Vitest** (unit + optional integration tests), **TypeScript** (`tsc`), shareable presets (`node`, `nextjs`, `extension`), and a unified CLI (`daas-ts` / `daas-sdk`) into a single versioned `devDependency` so teams can bootstrap and maintain TypeScript projects without config sprawl.

## Quick Start

```bash
npm install -D @daas-llc/ts-sdk
npx daas-ts init --preset node      # or nextjs | extension
```

Then run your entire local or CI pipeline with one command:

```bash
npm run ci          # check (Biome) -> typecheck (tsc) -> test (Vitest) -> build
npm run test:integration
```

## CLI Commands

| Command                                                     | Description                                                                                                        |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `daas-ts init [--preset node\|nextjs\|extension] [--force]` | Scaffold `biome.json`, `tsconfig.json`, `vitest.config.ts`, `.github/workflows/ci.yml`, and `package.json` scripts |
| `daas-ts lint`                                              | Run Biome linter                                                                                                   |
| `daas-ts format`                                            | Run Biome formatter (`--write` by default; pass `--check` to verify)                                               |
| `daas-ts check`                                             | Run Biome lint + format check                                                                                      |
| `daas-ts typecheck`                                         | Run TypeScript `tsc --noEmit`                                                                                      |
| `daas-ts test [--integration] [--watch]`                    | Run Vitest unit tests (or `*.integration.test.*` with `--integration`)                                             |
| `daas-ts build`                                             | Run preset-aware build (`tsc`, `next build`, or `make` / custom `buildCommand`)                                    |
| `daas-ts ci [--integration]`                                | Run full `check -> typecheck -> test -> build` pipeline                                                            |

## Shareable Config Exports

- `@daas-llc/ts-sdk/biome` (Node/TS base), `@daas-llc/ts-sdk/biome/nextjs`, `@daas-llc/ts-sdk/biome/extension`
- `@daas-llc/ts-sdk/tsconfig/base`, `@daas-llc/ts-sdk/tsconfig/node`, `@daas-llc/ts-sdk/tsconfig/nextjs`
- `@daas-llc/ts-sdk/vitest` (`createVitestConfig({ preset, includeIntegration })`)

## License

MIT — © 2026 DaaS LLC
