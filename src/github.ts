import { spawnSync } from "node:child_process";

export interface BranchProtectionOptions {
  branch?: string;
  requiredChecks?: string[];
  requiredApprovals?: number;
  enforceAdmins?: boolean;
  dismissStaleReviews?: boolean;
  requireLinearHistory?: boolean;
}

export interface GithubGovernanceOptions extends BranchProtectionOptions {
  dryRun?: boolean;
  deleteBranchOnMerge?: boolean;
  enableSecurity?: boolean;
}

export interface GithubGovernanceResult {
  repo: string;
  branch: string;
  dryRun: boolean;
  repoSettings: Record<string, unknown>;
  branchProtection: Record<string, unknown>;
  securitySettings: {
    vulnerabilityAlerts: boolean;
    automatedSecurityFixes: boolean;
    secretScanning: boolean;
    secretScanningPushProtection: boolean;
  };
}

const OWNER_REPO_REGEX = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

export function validateOwnerRepo(ownerRepo: string): string {
  const trimmed = ownerRepo.trim();
  if (!OWNER_REPO_REGEX.test(trimmed)) {
    throw new Error(`Invalid repository '${ownerRepo}'. Expected format: owner/repo.`);
  }
  return trimmed;
}

export function buildRepoSettingsPayload(opts: {
  deleteBranchOnMerge?: boolean;
  enableSecurity?: boolean;
}): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    delete_branch_on_merge: opts.deleteBranchOnMerge ?? true,
    allow_squash_merge: true,
    allow_merge_commit: false,
    allow_rebase_merge: true,
  };
  if (opts.enableSecurity !== false) {
    payload.security_and_analysis = {
      secret_scanning: { status: "enabled" },
      secret_scanning_push_protection: { status: "enabled" },
    };
  }
  return payload;
}

export function buildBranchProtectionPayload(
  opts: BranchProtectionOptions = {},
): Record<string, unknown> {
  const contexts =
    opts.requiredChecks && opts.requiredChecks.length > 0 ? opts.requiredChecks : ["verify"];
  return {
    required_status_checks: {
      strict: true,
      contexts,
    },
    enforce_admins: opts.enforceAdmins ?? false,
    required_pull_request_reviews: {
      dismiss_stale_reviews: opts.dismissStaleReviews ?? true,
      require_code_owner_reviews: false,
      required_approving_review_count: opts.requiredApprovals ?? 0,
    },
    restrictions: null,
    required_linear_history: opts.requireLinearHistory ?? true,
    allow_force_pushes: false,
    allow_deletions: false,
  };
}

function runGhApi(
  endpoint: string,
  method: "PATCH" | "PUT",
  payload?: Record<string, unknown>,
): void {
  const args = ["api", "--method", method, "-H", "Accept: application/vnd.github+json", endpoint];
  if (payload !== undefined) {
    args.push("--input", "-");
  }
  const res = spawnSync("gh", args, {
    input: payload !== undefined ? JSON.stringify(payload) : undefined,
    encoding: "utf8",
    stdio: ["pipe", "pipe", "pipe"],
  });
  if (res.error) {
    throw new Error(`Failed to invoke gh CLI: ${res.error.message}`);
  }
  if (res.status !== 0) {
    const details = (res.stderr || res.stdout || "").trim();
    throw new Error(`gh api ${method} ${endpoint} failed (exit ${res.status}): ${details}`);
  }
}

export function applyGithubGovernance(
  ownerRepo: string,
  opts: GithubGovernanceOptions = {},
): GithubGovernanceResult {
  const repo = validateOwnerRepo(ownerRepo);
  const branch = opts.branch?.trim() || "main";
  const enableSecurity = opts.enableSecurity ?? true;
  const repoSettings = buildRepoSettingsPayload({
    deleteBranchOnMerge: opts.deleteBranchOnMerge,
    enableSecurity,
  });
  const branchProtection = buildBranchProtectionPayload(opts);
  const securitySettings = {
    vulnerabilityAlerts: enableSecurity,
    automatedSecurityFixes: enableSecurity,
    secretScanning: enableSecurity,
    secretScanningPushProtection: enableSecurity,
  };

  if (!opts.dryRun) {
    runGhApi(`/repos/${repo}`, "PATCH", repoSettings);
    runGhApi(`/repos/${repo}/branches/${branch}/protection`, "PUT", branchProtection);
    if (enableSecurity) {
      runGhApi(`/repos/${repo}/vulnerability-alerts`, "PUT");
      runGhApi(`/repos/${repo}/automated-security-fixes`, "PUT");
    }
  }

  return {
    repo,
    branch,
    dryRun: Boolean(opts.dryRun),
    repoSettings,
    branchProtection,
    securitySettings,
  };
}
