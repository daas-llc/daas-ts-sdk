import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { SdkPreset } from "./presets.js";

export interface InitOptions {
  cwd: string;
  preset: SdkPreset;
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

function getBiomeExtend(preset: SdkPreset): string {
  if (preset === "nextjs") return "@daas-llc/ts-sdk/biome/nextjs";
  if (preset === "extension") return "@daas-llc/ts-sdk/biome/extension";
  return "@daas-llc/ts-sdk/biome";
}

export function getDefaultScripts(preset: SdkPreset): Record<string, string> {
  if (preset === "nextjs") {
    return {
      dev: "next dev",
      build: "next build",
      start: "next start",
      lint: "biome lint .",
      format: "biome format --write .",
      check: "biome check .",
      typecheck: "tsc --noEmit",
      test: "vitest run",
      "test:integration": "DAAS_TEST_INTEGRATION=1 vitest run",
      ci: "npm run check && npm run typecheck && npm test && npm run build",
    };
  }

  if (preset === "extension") {
    return {
      lint: "biome lint .",
      format: "biome format --write .",
      check: "biome check .",
      test: "vitest run",
      ci: "npm run check && npm test",
    };
  }

  return {
    lint: "biome lint .",
    format: "biome format --write .",
    check: "biome check .",
    typecheck: "tsc --noEmit",
    test: "vitest run",
    "test:integration": "DAAS_TEST_INTEGRATION=1 vitest run",
    build: "tsc -p tsconfig.json",
    ci: "npm run check && npm run typecheck && npm test && npm run build",
  };
}

function getCiWorkflow(): string {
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
        uses: actions/checkout@v7

      - name: Setup Node.js
        uses: actions/setup-node@v7
        with:
          node-version: "24"
          cache: npm

      - name: Install dependencies
        run: npm ci

      - name: Run CI pipeline
        run: npm run ci
`;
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
  writeIfAllowed(join(cwd, "vitest.config.mts"), vitestConfig, force, result);
  writeIfAllowed(join(cwd, ".github/workflows/ci.yml"), getCiWorkflow(), force, result);

  const pkgPath = join(cwd, "package.json");
  if (existsSync(pkgPath)) {
    const pkg = JSON.parse(readFileSync(pkgPath, "utf8")) as Record<string, unknown>;
    const existingScripts = (pkg.scripts as Record<string, string> | undefined) ?? {};
    const defaults = getDefaultScripts(preset);
    pkg.scripts = force ? { ...existingScripts, ...defaults } : { ...defaults, ...existingScripts };
    writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`, "utf8");
    result.updated.push(pkgPath);
  }

  return result;
}
