# `@daas-llc/ts-sdk`

One `devDependency` that standardizes **Biome**, **Vitest**, **TypeScript**, and **GitHub security** across Node, Next.js, and Chrome extension projects.

Every repo keeps standard `npm` / `pnpm` / `yarn` / `bun` scripts—no wrapper CLI to learn.

## Why Use It

- **Consistent linting & formatting** — Shared Biome presets with Sonar-style complexity, correctness, and security rules.
- **Zero-boilerplate testing** — `createVitestConfig` separates unit tests from opt-in integration tests (`DAAS_TEST_INTEGRATION=1`).
- **Strict TypeScript defaults** — Shareable `tsconfig` bases for `node` and `nextjs`.
- **Repeatable repo governance** — One command sets up branch protection, Dependabot alerts, automated security fixes, and secret scanning.

## Install

Requires **Node.js >= 24**.

```bash
# npm
npm install -D @daas-llc/ts-sdk

# pnpm
pnpm add -D @daas-llc/ts-sdk

# yarn
yarn add -D @daas-llc/ts-sdk

# bun
bun add -D @daas-llc/ts-sdk
```

Scaffold a project (`node`, `nextjs`, or `extension`):

```bash
npx @daas-llc/ts-sdk init --preset node
```

This writes `biome.json`, `tsconfig.json`, `vitest.config.mts`, `.github/workflows/ci.yml`, and standard `package.json` scripts:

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

## Exports

- `@daas-llc/ts-sdk/biome`, `@daas-llc/ts-sdk/biome/nextjs`, `@daas-llc/ts-sdk/biome/extension`
- `@daas-llc/ts-sdk/tsconfig/base`, `@daas-llc/ts-sdk/tsconfig/node`, `@daas-llc/ts-sdk/tsconfig/nextjs`
- `@daas-llc/ts-sdk/vitest` (`createVitestConfig({ preset, includeIntegration })`)
- `@daas-llc/ts-sdk/github` (`applyGithubGovernance`)

## Repo Governance

Apply standard `main` branch protection (PRs required, `verify` check, linear history, auto-delete merged branches) plus Dependabot alerts, automated security fixes, and secret scanning with push protection:

```bash
npx @daas-llc/ts-sdk github-setup owner/repo --dry-run
npx @daas-llc/ts-sdk github-setup owner/repo
```

## License

MIT — © 2026 DaaS LLC
