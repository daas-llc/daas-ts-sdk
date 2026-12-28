import type { ViteUserConfig } from "vitest/config";
import type { ForgePreset } from "./presets.js";

export interface CreateVitestConfigOptions {
  preset?: ForgePreset;
  includeIntegration?: boolean;
  include?: string[];
  exclude?: string[];
  test?: NonNullable<ViteUserConfig["test"]>;
}

const DEFAULT_UNIT_INCLUDE = ["tests/**/*.test.{ts,tsx,js,mjs}", "src/**/*.test.{ts,tsx,js,mjs}"];

const DEFAULT_INTEGRATION_INCLUDE = [
  "tests/**/*.integration.test.{ts,tsx,js,mjs}",
  "src/**/*.integration.test.{ts,tsx,js,mjs}",
];

const DEFAULT_EXCLUDE = [
  "**/node_modules/**",
  "**/dist/**",
  "**/dist-tests/**",
  "**/.next/**",
  "**/out/**",
  "**/submodules/**",
];

export function createVitestConfig(options: CreateVitestConfigOptions = {}): ViteUserConfig {
  const runIntegration = options.includeIntegration ?? process.env.DAAS_TEST_INTEGRATION === "1";

  const include =
    options.include ?? (runIntegration ? DEFAULT_INTEGRATION_INCLUDE : DEFAULT_UNIT_INCLUDE);

  const exclude = [
    ...DEFAULT_EXCLUDE,
    ...(runIntegration ? [] : ["**/*.integration.test.{ts,tsx,js,mjs}"]),
    ...(options.exclude ?? []),
  ];

  return {
    test: {
      environment: "node",
      include,
      exclude,
      passWithNoTests: true,
      ...options.test,
    },
  };
}
