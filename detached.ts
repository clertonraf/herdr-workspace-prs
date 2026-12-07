import { spawnSync } from "node:child_process";

const SKIPPED_BRANCHES = new Set(["main", "master", "develop", "HEAD"]);

// A worktree on a detached HEAD (typical after a merge-and-test on a commit) has no branch name, so no PR
// can be looked up. If a branch points at the same commit, that is the branch whose PR to show: a local
// branch first, then an origin branch (the local one can lag behind a commit rebuilt from the remote head).
export function branchPointingAtHead(root: string): string | null {
  try {
    const res = spawnSync(
      "git",
      ["-C", root, "for-each-ref", "--points-at", "HEAD", "--format=%(refname)", "refs/heads", "refs/remotes/origin"],
      { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
    );
    if (res.status !== 0 || !res.stdout) return null;
    const refs = res.stdout.split("\n").map((s) => s.trim()).filter(Boolean);
    const names = (prefix: string) =>
      refs.filter((r) => r.startsWith(prefix)).map((r) => r.slice(prefix.length)).filter((n) => !SKIPPED_BRANCHES.has(n));
    return names("refs/heads/")[0] ?? names("refs/remotes/origin/")[0] ?? null;
  } catch {
    return null;
  }
}
