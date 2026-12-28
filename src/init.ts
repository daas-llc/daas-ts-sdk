import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { ForgePreset } from "./presets.js";

export interface InitOptions {
  cwd: string;
  preset: ForgePreset;
  force?: boolean;
}

export interface InitResult {
  created: string[];
  skipped: string[];
  updated: string[];
}

function writeIfAllowed(
  filePath: string,
  content: string,
  force: boolean,
  result: InitResult,
): void {
  if (existsSync(filePath) && !force) {
    result.skipped.push(filePath);
    return;
  }
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, content, "utf8");
  result.created.push(filePath);
}

function getBiomeExtend(preset: ForgePreset): string {
  if (preset === "nextjs") return "@daas-llc/ts-sdk/biome/nextjs";
  if (preset === "extension") return "@daas-llc/ts-sdk/biome/extension";
  return "@daas-llc/ts-sdk/biome";
}

function getCiWorkflow(preset: ForgePreset): string {
  const extraVerify =
    preset === "nextjs"
      ? `
      - name: Run CI pipeline
        run: npm run ci
`
      : `
      - name: Run CI pipeline
        run: npm run ci
`;

  return `name: CI

on:
  pull_request:
    branches: [main]
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read

concurrency:
  group: ci-\${{ github.ref }}
  cancel-in-progress: true

jobs:
  verify:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm

      - name: Install dependencies
        run: npm ci
${extraVerify}`;
}

export function initProject(opts: InitOptions): InitResult {
  const { cwd, preset, force = false } = opts;
  const result: InitResult = { created: [], skipped: [], updated: [] };

  const biomeJson = `${JSON.stringify(
    {
      $schema: "https://biomejs.dev/schemas/2.6.12/schema.json",
      extends: [getBiomeExtend(preset)],
    },
    null,
    2,
  )}\n`;
  writeIfAllowed(join(cwd, "biome.json"), biomeJson, force, result);

  if (preset === "node") {
    const tsconfig = `${JSON.stringify(
      {
        extends: "@daas-llc/ts-sdk/tsconfig/node",
        compilerOptions: {
          rootDir: "src",
          outDir: "dist",
          types: ["node"],
        },
        include: ["src/**/*.ts"],
      },
      null,
      2,
    )}\n`;
    writeIfAllowed(join(cwd, "tsconfig.json"), tsconfig, force, result);
  } else if (preset === "nextjs") {
    const tsconfig = `${JSON.stringify(
      {
        extends: "@daas-llc/ts-sdk/tsconfig/nextjs",
        compilerOptions: {
          paths: {
            "@/*": ["./src/*"],
          },
        },
        include: ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
        exclude: ["node_modules"],
      },
      null,
      2,
    )}\n`;
    writeIfAllowed(join(cwd, "tsconfig.json"), tsconfig, force, result);
  }

  const vitestConfig = `import { createVitestConfig } from "@daas-llc/ts-sdk/vitest";

export default createVitestConfig({ preset: "${preset}" });
`;
  writeIfAllowed(join(cwd, "vitest.config.ts"), vitestConfig, force, result);

  writeIfAllowed(join(cwd, ".github/workflows/ci.yml"), getCiWorkflow(preset), force, result);

  const pkgPath = join(cwd, "package.json");
  if (existsSync(pkgPath)) {
    const pkg = JSON.parse(readFileSync(pkgPath, "utf8")) as Record<string, unknown>;
    const scripts = (pkg.scripts as Record<string, string> | undefined) ?? {};
    pkg.scripts = {
      ...scripts,
      lint: "daas-ts lint",
      format: "daas-ts format",
      check: "daas-ts check",
      typecheck: "daas-ts typecheck",
      test: "daas-ts test",
      "test:integration": "daas-ts test --integration",
      build: "daas-ts build",
      ci: "daas-ts ci",
    };
    pkg.daasTsSdk = {
      ...((pkg.daasTsSdk as Record<string, unknown> | undefined) ?? {}),
      preset,
    };
    writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`, "utf8");
    result.updated.push(pkgPath);
  }

  return result;
}
