import { spawn } from "bun";

// Open PRs whose head branch carries the pane's ticket id. A ticket's PR branch may be
// named differently from any worktree directory (or have no worktree at all), so the
// worktree scan alone misses it.
export function openPrsForTicket(list: any[], ticketHint: string): any[] {
  const re = new RegExp(`(^|[^0-9a-z])${ticketHint.toLowerCase().replace(/[^a-z0-9]/g, "\\$&")}([^0-9]|$)`);
  return list
    .filter((p) => p?.state === "OPEN" && re.test(String(p.headRefName || "").toLowerCase()))
    .sort((a, b) => b.number - a.number);
}

export async function fetchOpenPrsForTicket(fullRepo: string, ticketHint: string): Promise<any[]> {
  try {
    const proc = spawn(
      ["gh", "pr", "list", "--repo", fullRepo, "--author", "@me", "--state", "open", "--limit", "100",
       "--json", "number,title,state,isDraft,url,mergeStateStatus,statusCheckRollup,headRefName"],
      { stdout: "pipe", stderr: "ignore" },
    );
    const text = await new Response(proc.stdout).text();
    await proc.exited;
    const list = JSON.parse(text || "[]");
    return Array.isArray(list) ? openPrsForTicket(list, ticketHint) : [];
  } catch {
    return [];
  }
}
