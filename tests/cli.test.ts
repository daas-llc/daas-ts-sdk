import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runCli } from "../src/cli.js";
import { getDefaultScripts, initProject } from "../src/init.js";
import { detectPreset } from "../src/presets.js";
import { createVitestConfig } from "../src/vitest.js";

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "daas-ts-sdk-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && existsSync(dir)) {
      rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe("@daas-llc/ts-sdk", () => {
  it("detects node, nextjs, and extension presets automatically", () => {
    const nodeDir = makeTempDir();
    expect(detectPreset(nodeDir)).toBe("node");

    const nextDir = makeTempDir();
    writeFileSync(join(nextDir, "next.config.ts"), "export default {};\n");
    expect(detectPreset(nextDir)).toBe("nextjs");

    const extDir = makeTempDir();
    writeFileSync(join(extDir, "manifest.json"), "{}\n");
    expect(detectPreset(extDir)).toBe("extension");
  });

  it("scaffolds biome, tsconfig, vitest.config.mts, CI workflow, and standard npm scripts", () => {
    const dir = makeTempDir();
    writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "sample-app" }, null, 2));

    const res = initProject({ cwd: dir, preset: "node" });
    expect(res.created.length).toBe(4);
    expect(existsSync(join(dir, "biome.json"))).toBe(true);
    expect(existsSync(join(dir, "tsconfig.json"))).toBe(true);
    expect(existsSync(join(dir, "vitest.config.mts"))).toBe(true);
    expect(existsSync(join(dir, ".github/workflows/ci.yml"))).toBe(true);

    const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as {
      scripts: Record<string, string>;
    };
    expect(pkg.scripts).toEqual(getDefaultScripts("node"));
    expect(pkg.scripts.lint).toBe("biome lint .");
    expect(pkg.scripts.test).toBe("vitest run");
    expect(pkg.scripts.typecheck).toBe("tsc --noEmit");
    expect(pkg.scripts.build).toBe("tsc -p tsconfig.json");
  });

  it("separates unit and integration test globs in createVitestConfig", () => {
    const unitCfg = createVitestConfig({ includeIntegration: false });
    expect(unitCfg.test?.exclude).toContain("**/*.integration.test.{ts,tsx,js,mjs}");

    const intCfg = createVitestConfig({ includeIntegration: true });
    expect(intCfg.test?.include).toContain("tests/**/*.integration.test.{ts,tsx,js,mjs}");
  });

  it("returns exit code 0 for --help and exit code 2 for unknown commands", async () => {
    expect(await runCli(["--help"])).toBe(0);
    expect(await runCli(["not-a-command"])).toBe(2);
  });
});
