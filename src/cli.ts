import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { applyGithubGovernance } from "./github.js";
import { initProject } from "./init.js";
import { detectPreset, type ForgePreset, isForgePreset, readProjectConfig } from "./presets.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const SDK_ROOT = resolve(__dirname, "..");
const require = createRequire(import.meta.url);

function resolveLocalBin(name: string, cwd: string): string {
  const candidates = [
    join(cwd, "node_modules", ".bin", name),
    join(SDK_ROOT, "node_modules", ".bin", name),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  return name;
}

function resolvePackageBin(pkgName: string, binKey: string): string {
  const pkgJsonPath = require.resolve(`${pkgName}/package.json`);
  const pkgJson = require(pkgJsonPath) as { bin?: string | Record<string, string> };
  const rel = typeof pkgJson.bin === "string" ? pkgJson.bin : pkgJson.bin?.[binKey];
  if (!rel) {
    throw new Error(`Could not resolve binary '${binKey}' from package '${pkgName}'.`);
  }
  return resolve(dirname(pkgJsonPath), rel);
}

function runCommand(
  command: string,
  args: string[],
  opts: { cwd: string; env?: NodeJS.ProcessEnv },
): number {
  const res = spawnSync(command, args, {
    cwd: opts.cwd,
    env: { ...process.env, ...opts.env },
    stdio: "inherit",
  });
  if (res.error) {
    process.stderr.write(`[daas-ts] Failed to execute '${command}': ${res.error.message}\n`);
    return 1;
  }
  return res.status ?? 1;
}

function runNodeBin(
  scriptPath: string,
  args: string[],
  opts: { cwd: string; env?: NodeJS.ProcessEnv },
): number {
  return runCommand(process.execPath, [scriptPath, ...args], opts);
}

function runBiome(
  subcommand: "lint" | "format" | "check",
  extraArgs: string[],
  cwd: string,
): number {
  const biomeBin = resolveLocalBin("biome", cwd);
  const args =
    subcommand === "format" && !extraArgs.includes("--check")
      ? ["format", "--write", ...(extraArgs.length > 0 ? extraArgs : ["."])]
      : [subcommand, ...(extraArgs.length > 0 ? extraArgs : ["."])];
  return runCommand(biomeBin, args, { cwd });
}

function runTypecheck(extraArgs: string[], cwd: string, preset: ForgePreset): number {
  const projectConfig = readProjectConfig(cwd);
  if (projectConfig.typecheck === false) {
    process.stdout.write("[daas-ts] Typecheck disabled by package.json#daasTsSdk.typecheck.\n");
    return 0;
  }
  if (!existsSync(join(cwd, "tsconfig.json"))) {
    if (preset === "extension") {
      process.stdout.write(
        "[daas-ts] No tsconfig.json found (extension preset) — skipping typecheck.\n",
      );
      return 0;
    }
    process.stderr.write("[daas-ts] Missing tsconfig.json in project root.\n");
    return 1;
  }
  const tscBin = resolvePackageBin("typescript", "tsc");
  return runNodeBin(tscBin, ["--noEmit", ...extraArgs], { cwd });
}

function runTests(extraArgs: string[], cwd: string): number {
  const projectConfig = readProjectConfig(cwd);
  if (projectConfig.testCommand && projectConfig.testCommand.length > 0) {
    const [cmd, ...cmdArgs] = projectConfig.testCommand;
    return runCommand(cmd, [...cmdArgs, ...extraArgs], { cwd });
  }

  const integration = extraArgs.includes("--integration");
  const watch = extraArgs.includes("--watch");
  const filteredArgs = extraArgs.filter((a) => a !== "--integration" && a !== "--watch");
  const vitestBin = resolvePackageBin("vitest", "vitest");
  const vitestArgs = watch ? filteredArgs : ["run", ...filteredArgs];

  return runNodeBin(vitestBin, vitestArgs, {
    cwd,
    env: integration ? { DAAS_TEST_INTEGRATION: "1" } : undefined,
  });
}

function runBuild(extraArgs: string[], cwd: string, preset: ForgePreset): number {
  const projectConfig = readProjectConfig(cwd);
  if (projectConfig.buildCommand && projectConfig.buildCommand.length > 0) {
    const [cmd, ...cmdArgs] = projectConfig.buildCommand;
    return runCommand(cmd, [...cmdArgs, ...extraArgs], { cwd });
  }

  if (preset === "nextjs") {
    const nextBin = resolveLocalBin("next", cwd);
    return runCommand(nextBin, ["build", ...extraArgs], { cwd });
  }

  if (preset === "extension") {
    if (existsSync(join(cwd, "Makefile"))) {
      return runCommand("make", extraArgs, { cwd });
    }
    process.stdout.write(
      "[daas-ts] No Makefile or custom buildCommand configured — nothing to build.\n",
    );
    return 0;
  }

  const tscBin = resolvePackageBin("typescript", "tsc");
  return runNodeBin(tscBin, ["-p", "tsconfig.json", ...extraArgs], { cwd });
}

function printHelp(): void {
  process.stdout.write(`@daas-llc/ts-sdk (daas-ts / daas-sdk)

Usage:
  daas-ts <command> [options]

Commands:
  init [--preset node|nextjs|extension] [--force]   Bootstrap configs, scripts & CI workflow
  lint [biome args...]                              Run Biome linter
  format [biome args...]                            Run Biome formatter (--write by default)
  check [biome args...]                             Run Biome lint + format check
  typecheck [tsc args...]                           Run TypeScript --noEmit check
  test [--integration] [--watch] [vitest args...]   Run Vitest unit (or integration) tests
  build [args...]                                   Run preset-aware build (tsc / next / make)
  ci [--integration]                                Run check -> typecheck -> test -> build
  github-setup <owner/repo> [--dry-run]             Apply standard branch protection & repo hygiene
  help                                              Show this help message
`);
}

export async function runCli(argv: string[], cwd: string = process.cwd()): Promise<number> {
  const [command, ...rest] = argv;
  if (!command || command === "-h" || command === "--help" || command === "help") {
    printHelp();
    return 0;
  }

  if (command === "init") {
    const presetFlagIdx = rest.indexOf("--preset");
    const requestedPreset = presetFlagIdx >= 0 ? rest[presetFlagIdx + 1] : undefined;
    let preset: ForgePreset = detectPreset(cwd);
    if (requestedPreset !== undefined) {
      if (!isForgePreset(requestedPreset)) {
        process.stderr.write(
          `[daas-ts] Invalid preset '${requestedPreset}'. Expected: node, nextjs, or extension.\n`,
        );
        return 2;
      }
      preset = requestedPreset;
    }
    const force = rest.includes("--force");
    const result = initProject({ cwd, preset, force });
    process.stdout.write(`[daas-ts] Initialized preset '${preset}'.\n`);
    if (result.created.length > 0) {
      process.stdout.write(`  Created: ${result.created.join(", ")}\n`);
    }
    if (result.updated.length > 0) {
      process.stdout.write(`  Updated: ${result.updated.join(", ")}\n`);
    }
    if (result.skipped.length > 0) {
      process.stdout.write(`  Skipped (exists): ${result.skipped.join(", ")}\n`);
    }
    return 0;
  }

  if (command === "github-setup") {
    const targetRepo = rest.find((arg) => !arg.startsWith("-"));
    if (!targetRepo) {
      process.stderr.write("[daas-ts] Usage: daas-ts github-setup <owner/repo> [--dry-run]\n");
      return 2;
    }
    const branchIdx = rest.indexOf("--branch");
    const branch = branchIdx >= 0 ? rest[branchIdx + 1] : "main";
    const checkIdx = rest.indexOf("--check");
    const requiredChecks =
      checkIdx >= 0 && rest[checkIdx + 1]
        ? rest[checkIdx + 1]
            .split(",")
            .map((c) => c.trim())
            .filter(Boolean)
        : ["verify"];
    const approvalsIdx = rest.indexOf("--approvals");
    const requiredApprovals =
      approvalsIdx >= 0 && rest[approvalsIdx + 1] ? Number(rest[approvalsIdx + 1]) : 0;
    const enforceAdmins = rest.includes("--enforce-admins");
    const dryRun = rest.includes("--dry-run");

    try {
      const res = applyGithubGovernance(targetRepo, {
        branch,
        requiredChecks,
        requiredApprovals,
        enforceAdmins,
        dryRun,
      });
      process.stdout.write(
        `${dryRun ? "[DRY-RUN] " : ""}[daas-ts] Configured GitHub governance for ${res.repo} (branch: ${res.branch}).\n`,
      );
      if (dryRun) {
        process.stdout.write(`${JSON.stringify(res, null, 2)}\n`);
      }
      return 0;
    } catch (err) {
      process.stderr.write(`[daas-ts] ${err instanceof Error ? err.message : String(err)}\n`);
      return 1;
    }
  }

  const preset = detectPreset(cwd);

  switch (command) {
    case "lint":
      return runBiome("lint", rest, cwd);
    case "format":
      return runBiome("format", rest, cwd);
    case "check":
      return runBiome("check", rest, cwd);
    case "typecheck":
      return runTypecheck(rest, cwd, preset);
    case "test":
      return runTests(rest, cwd);
    case "build":
      return runBuild(rest, cwd, preset);
    case "ci": {
      const includeIntegration = rest.includes("--integration");
      const steps: Array<{ name: string; run: () => number }> = [
        { name: "check", run: () => runBiome("check", [], cwd) },
        { name: "typecheck", run: () => runTypecheck([], cwd, preset) },
        { name: "test", run: () => runTests([], cwd) },
      ];
      if (includeIntegration) {
        steps.push({ name: "test:integration", run: () => runTests(["--integration"], cwd) });
      }
      steps.push({ name: "build", run: () => runBuild([], cwd, preset) });

      for (const step of steps) {
        process.stdout.write(`\n[daas-ts] Running ${step.name} (${preset})...\n`);
        const code = step.run();
        if (code !== 0) {
          process.stderr.write(`[daas-ts] Step '${step.name}' failed with exit code ${code}.\n`);
          return code;
        }
      }
      process.stdout.write("\n[daas-ts] CI pipeline passed.\n");
      return 0;
    }
    default:
      process.stderr.write(`[daas-ts] Unknown command '${command}'. Run 'daas-ts --help'.\n`);
      return 2;
  }
}
