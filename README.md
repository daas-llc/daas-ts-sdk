# `@daas-llc/ts-sdk`

Standardized TypeScript & Node.js dev-toolchain defaults by **DaaS LLC** (`https://daas.llc`).

Installs **Biome** (lint + format), **Vitest** (unit + optional integration tests), and **TypeScript** (`tsc`) as a single versioned `devDependency` with shareable presets (`node`, `nextjs`, `extension`)—so every project runs **standard `npm` / `pnpm` / `yarn` / `bun` scripts** directly, with zero custom wrapper CLI to learn.

## Quick Start

```bash
npm install -D @daas-llc/ts-sdk
npx @daas-llc/ts-sdk init --preset node   # or nextjs | extension
```

This writes standard configs (`biome.json`, `tsconfig.json`, `vitest.config.mts`, `.github/workflows/ci.yml`) and standard `package.json` scripts:

```bash
npm run check             # biome check .
npm run lint              # biome lint .
npm run format            # biome format --write .
npm run typecheck         # tsc --noEmit
npm test                  # vitest run
npm run test:integration  # DAAS_TEST_INTEGRATION=1 vitest run
npm run build             # tsc -p tsconfig.json (or next build)
npm run ci                # check && typecheck && test && build
```

## Shareable Config Exports

- `@daas-llc/ts-sdk/biome`, `@daas-llc/ts-sdk/biome/nextjs`, `@daas-llc/ts-sdk/biome/extension`
- `@daas-llc/ts-sdk/tsconfig/base`, `@daas-llc/ts-sdk/tsconfig/node`, `@daas-llc/ts-sdk/tsconfig/nextjs`
- `@daas-llc/ts-sdk/vitest` (`createVitestConfig({ preset, includeIntegration })`)
- `@daas-llc/ts-sdk/github` (reusable GitHub branch protection & repo hygiene)

## Optional One-Time Repo Governance

Apply DaaS LLC's standard GitHub `main` branch protection (PRs required, `verify` CI check required, linear history, auto-delete merged branches):

```bash
npx @daas-llc/ts-sdk github-setup daas-llc/your-repo --dry-run
npx @daas-llc/ts-sdk github-setup daas-llc/your-repo
```

## License

MIT — © 2026 DaaS LLC
