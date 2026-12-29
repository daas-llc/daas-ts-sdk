import { describe, expect, it } from "vitest";
import {
  applyGithubGovernance,
  buildBranchProtectionPayload,
  buildRepoSettingsPayload,
  validateOwnerRepo,
} from "../src/github.js";

describe("@daas-llc/ts-sdk github governance", () => {
  it("validates owner/repo strings strictly", () => {
    expect(validateOwnerRepo("daas-llc/daas-ts-sdk")).toBe("daas-llc/daas-ts-sdk");
    expect(() => validateOwnerRepo("invalid-repo")).toThrow(/Expected format: owner\/repo/);
    expect(() => validateOwnerRepo("a/b/c")).toThrow(/Expected format: owner\/repo/);
  });

  it("builds standard branch protection requiring PRs, linear history, and verify check", () => {
    const payload = buildBranchProtectionPayload({
      requiredChecks: ["verify"],
      requiredApprovals: 1,
      enforceAdmins: true,
    });
    expect(payload.required_status_checks).toEqual({ strict: true, contexts: ["verify"] });
    expect(payload.enforce_admins).toBe(true);
    expect(payload.allow_force_pushes).toBe(false);
    expect(payload.allow_deletions).toBe(false);
    expect(payload.required_linear_history).toBe(true);
    expect(payload.required_pull_request_reviews).toEqual({
      dismiss_stale_reviews: true,
      require_code_owner_reviews: false,
      required_approving_review_count: 1,
    });
  });

  it("supports dry-run governance preview without invoking gh CLI", () => {
    const res = applyGithubGovernance("daas-llc/daas-ts-sdk", { dryRun: true });
    expect(res.dryRun).toBe(true);
    expect(res.branch).toBe("main");
    expect(res.repoSettings).toEqual(
      buildRepoSettingsPayload({ deleteBranchOnMerge: true, enableSecurity: true }),
    );
    expect(res.securitySettings).toEqual({
      vulnerabilityAlerts: true,
      automatedSecurityFixes: true,
      secretScanning: true,
      secretScanningPushProtection: true,
    });
  });
});
