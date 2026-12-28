import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export type ForgePreset = "node" | "nextjs" | "extension";

export interface ProjectSdkConfig {
  preset?: ForgePreset;
  buildCommand?: string[];
  testCommand?: string[];
  typecheck?: boolean;
}

export function isForgePreset(value: unknown): value is ForgePreset {
  return value === "node" || value === "nextjs" || value === "extension";
}

export function readProjectConfig(cwd: string): ProjectSdkConfig {
  const pkgPath = join(cwd, "package.json");
  if (!existsSync(pkgPath)) {
    return {};
  }
  try {
    const pkg = JSON.parse(readFileSync(pkgPath, "utf8")) as Record<string, unknown>;
    const raw = pkg.daasTsSdk;
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      return raw as ProjectSdkConfig;
    }
  } catch {
    return {};
  }
  return {};
}

export function detectPreset(cwd: string): ForgePreset {
  const configured = readProjectConfig(cwd).preset;
  if (isForgePreset(configured)) {
    return configured;
  }

  if (
    existsSync(join(cwd, "next.config.ts")) ||
    existsSync(join(cwd, "next.config.mjs")) ||
    existsSync(join(cwd, "next.config.js"))
  ) {
    return "nextjs";
  }

  if (
    existsSync(join(cwd, "manifest.json")) ||
    existsSync(join(cwd, "webextensions/manifest.json"))
  ) {
    return "extension";
  }

  return "node";
}
