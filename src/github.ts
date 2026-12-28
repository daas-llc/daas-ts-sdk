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
}

export interface GithubGovernanceResult {
  repo: string;
  branch: string;
  dryRun: boolean;
  repoSettings: Record<string, unknown>;
  branchProtection: Record<string, unknown>;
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
}): Record<string, unknown> {
  return {
    delete_branch_on_merge: opts.deleteBranchOnMerge ?? true,
    allow_squash_merge: true,
    allow_merge_commit: false,
    allow_rebase_merge: true,
  };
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
  payload: Record<string, unknown>,
): void {
  const res = spawnSync(
    "gh",
    [
      "api",
      "--method",
      method,
      "-H",
      "Accept: application/vnd.github+json",
      endpoint,
      "--input",
      "-",
    ],
    {
      input: JSON.stringify(payload),
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
    },
  );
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
  const repoSettings = buildRepoSettingsPayload({
    deleteBranchOnMerge: opts.deleteBranchOnMerge,
  });
  const branchProtection = buildBranchProtectionPayload(opts);

  if (!opts.dryRun) {
    runGhApi(`/repos/${repo}`, "PATCH", repoSettings);
    runGhApi(`/repos/${repo}/branches/${branch}/protection`, "PUT", branchProtection);
  }

  return {
    repo,
    branch,
    dryRun: Boolean(opts.dryRun),
    repoSettings,
    branchProtection,
  };
}
