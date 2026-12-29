import { applyGithubGovernance } from "./github.js";
import { initProject } from "./init.js";
import { detectPreset, isSdkPreset, type SdkPreset } from "./presets.js";

function printHelp(): void {
  process.stdout.write(`@daas-llc/ts-sdk — Standardized TypeScript & Node.js defaults

Usage:
  npx @daas-llc/ts-sdk init [--preset node|nextjs|extension] [--force]
  npx @daas-llc/ts-sdk github-setup <owner/repo> [--branch main] [--check verify] [--approvals 0] [--enforce-admins] [--dry-run]

Day-to-day development uses standard package manager commands directly:
  npm run check          # biome check .
  npm run lint           # biome lint .
  npm run format         # biome format --write .
  npm run typecheck      # tsc --noEmit
  npm test               # vitest run
  npm run build          # tsc / next build
  npm run ci             # full verification pipeline
`);
}

function getFlagValue(args: string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  return idx >= 0 ? args[idx + 1] : undefined;
}

function handleInit(rest: string[], cwd: string): number {
  const requestedPreset = getFlagValue(rest, "--preset");
  let preset: SdkPreset = detectPreset(cwd);
  if (requestedPreset !== undefined) {
    if (!isSdkPreset(requestedPreset)) {
      process.stderr.write(
        `[@daas-llc/ts-sdk] Invalid preset '${requestedPreset}'. Expected: node, nextjs, or extension.\n`,
      );
      return 2;
    }
    preset = requestedPreset;
  }

  const result = initProject({ cwd, preset, force: rest.includes("--force") });
  process.stdout.write(
    `[@daas-llc/ts-sdk] Initialized preset '${preset}' with standard npm scripts.\n`,
  );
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

function handleGithubSetup(rest: string[]): number {
  const targetRepo = rest.find((arg) => !arg.startsWith("-"));
  if (!targetRepo) {
    process.stderr.write(
      "[@daas-llc/ts-sdk] Usage: npx @daas-llc/ts-sdk github-setup <owner/repo> [--dry-run]\n",
    );
    return 2;
  }

  const branch = getFlagValue(rest, "--branch") ?? "main";
  const checkRaw = getFlagValue(rest, "--check");
  const requiredChecks = checkRaw
    ? checkRaw
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean)
    : ["verify"];
  const approvalsRaw = getFlagValue(rest, "--approvals");
  const requiredApprovals = approvalsRaw ? Number(approvalsRaw) : 0;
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
      `${dryRun ? "[DRY-RUN] " : ""}[@daas-llc/ts-sdk] Configured GitHub governance for ${res.repo} (branch: ${res.branch}).\n`,
    );
    if (dryRun) {
      process.stdout.write(`${JSON.stringify(res, null, 2)}\n`);
    }
    return 0;
  } catch (err) {
    process.stderr.write(
      `[@daas-llc/ts-sdk] ${err instanceof Error ? err.message : String(err)}\n`,
    );
    return 1;
  }
}

export function runCli(argv: string[], cwd: string = process.cwd()): Promise<number> {
  const [command, ...rest] = argv;
  if (!command || command === "-h" || command === "--help" || command === "help") {
    printHelp();
    return Promise.resolve(0);
  }
  if (command === "init") {
    return Promise.resolve(handleInit(rest, cwd));
  }
  if (command === "github-setup") {
    return Promise.resolve(handleGithubSetup(rest));
  }

  process.stderr.write(`[@daas-llc/ts-sdk] Unknown command '${command}'. Run with --help.\n`);
  return Promise.resolve(2);
}
