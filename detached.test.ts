import { describe, expect, it } from "bun:test";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { branchPointingAtHead } from "./detached.ts";

function git(cwd: string, ...args: string[]) {
  const r = spawnSync("git", ["-C", cwd, "-c", "user.email=t@t", "-c", "user.name=t", ...args], { encoding: "utf8" });
  if (r.status !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr}`);
  return r.stdout.trim();
}

function repo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "detached-"));
  git(dir, "init", "-q", "-b", "main");
  git(dir, "commit", "-q", "--allow-empty", "-m", "one");
  return dir;
}

describe("branchPointingAtHead", () => {
  it("returns the feature branch that points at a detached HEAD", () => {
    const dir = repo();
    git(dir, "branch", "ab-1-feature");
    git(dir, "checkout", "-q", "--detach");
    expect(branchPointingAtHead(dir)).toBe("ab-1-feature");
  });

  it("ignores main, master and develop", () => {
    const dir = repo();
    git(dir, "branch", "develop");
    git(dir, "checkout", "-q", "--detach");
    expect(branchPointingAtHead(dir)).toBeNull();
  });

  it("returns null when no branch points at HEAD", () => {
    const dir = repo();
    git(dir, "checkout", "-q", "--detach");
    git(dir, "commit", "-q", "--allow-empty", "-m", "two");
    expect(branchPointingAtHead(dir)).toBeNull();
  });

  it("works from a linked worktree whose HEAD is detached", () => {
    const dir = repo();
    git(dir, "branch", "ab-2-feature");
    const wt = path.join(os.tmpdir(), `detached-wt-${Date.now()}`);
    git(dir, "worktree", "add", "-q", "--detach", wt, "ab-2-feature");
    expect(branchPointingAtHead(wt)).toBe("ab-2-feature");
  });

  it("uses the origin branch when the local branch is behind the detached commit", () => {
    const dir = repo();
    git(dir, "branch", "ab-3-feature");
    git(dir, "commit", "-q", "--allow-empty", "-m", "two");
    git(dir, "update-ref", "refs/remotes/origin/ab-3-feature", "HEAD");
    git(dir, "update-ref", "refs/remotes/origin/HEAD", "HEAD");
    git(dir, "checkout", "-q", "--detach");
    expect(branchPointingAtHead(dir)).toBe("ab-3-feature");
  });

  it("prefers a local branch and never returns origin/HEAD or origin/main", () => {
    const dir = repo();
    git(dir, "update-ref", "refs/remotes/origin/main", "HEAD");
    git(dir, "update-ref", "refs/remotes/origin/HEAD", "HEAD");
    git(dir, "checkout", "-q", "--detach");
    expect(branchPointingAtHead(dir)).toBeNull();
  });

  it("returns null for a path that is not a repository", () => {
    expect(branchPointingAtHead(os.tmpdir())).toBeNull();
  });
});
