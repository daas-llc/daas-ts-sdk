import { existsSync } from "node:fs";
import { join } from "node:path";

export type SdkPreset = "node" | "nextjs" | "extension";

export function isSdkPreset(value: unknown): value is SdkPreset {
  return value === "node" || value === "nextjs" || value === "extension";
}

export function detectPreset(cwd: string): SdkPreset {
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
