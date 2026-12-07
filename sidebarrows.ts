import fs from "node:fs";

export const MARKER_START = "# >>> herdr-workspace-prs sidebar rows (kept in place by the plugin daemon)";
export const MARKER_END = "# <<< herdr-workspace-prs sidebar rows";

const COLORS: Array<[string, string]> = [
  ["health_ready", "#a6e3a1"],
  ["health_ci_fail", "#f38ba8"],
  ["health_behind", "#f9e2af"],
  ["health_pending", "#9399b2"],
  ["repo", "#89b4fa"],
  ["num", "#f9e2af"],
  ["open", "#a6e3a1"],
  ["merged", "#cba6f7"],
  ["draft", "#9399b2"],
  ["closed", "#f38ba8"],
];

function rowFor(slot: number): string {
  const cells = COLORS.map(([name, fg]) => `{ token = "$pr_${slot}_${name}", fg = "${fg}" }`);
  return `  [${cells.join(", ")}],`;
}

export function buildRows(max: number): string {
  const rows = Array.from({ length: max }, (_, i) => rowFor(i + 1));
  return ["  " + MARKER_START, ...rows, "  " + MARKER_END].join("\n");
}

// Index of the "]" that closes the array opened by the "[" at `open`, skipping strings and comments.
function closingBracket(text: string, open: number): number {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    const c = text[i];
    if (c === "#") {
      while (i < text.length && text[i] !== "\n") i++;
    } else if (c === '"' || c === "'") {
      const quote = c;
      i++;
      while (i < text.length && text[i] !== quote) {
        if (quote === '"' && text[i] === "\\") i++;
        i++;
      }
    } else if (c === "[") {
      depth++;
    } else if (c === "]") {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

export function ensureRows(toml: string, max: number): { text: string; changed: boolean; reason?: string } {
  if (toml.includes(MARKER_START)) return { text: toml, changed: false, reason: "rows already present" };

  const header = toml.search(/^\[ui\.sidebar\.spaces\]\s*$/m);
  const none = { text: toml, changed: false, reason: "no [ui.sidebar.spaces] rows array" };
  if (header < 0) return none;

  const rest = toml.slice(header + 1);
  const nextTable = rest.search(/^\[/m);
  const sectionEnd = nextTable < 0 ? toml.length : header + 1 + nextTable;
  const rowsAt = toml.slice(header, sectionEnd).search(/^rows\s*=\s*\[/m);
  if (rowsAt < 0) return none;

  const open = header + rowsAt + toml.slice(header + rowsAt).indexOf("[");
  const close = closingBracket(toml, open);
  if (close < 0) return none;

  let before = toml.slice(0, close);
  const trimmed = before.replace(/\s+$/, "");
  const last = trimmed[trimmed.length - 1];
  if (last !== "," && last !== "[") before = trimmed + ",\n";
  else before = trimmed + "\n";
  return { text: before + buildRows(max) + "\n" + toml.slice(close), changed: true };
}

export function ensureSidebarRowsFile(
  configPath: string,
  max: number,
  log: (msg: string) => void,
  reload: () => void,
): void {
  let current: string;
  try {
    current = fs.readFileSync(configPath, "utf8");
  } catch (e: any) {
    log(`sidebar rows: cannot read ${configPath}: ${e?.message}`);
    return;
  }
  const r = ensureRows(current, max);
  if (!r.changed) {
    if (r.reason !== "rows already present") log(`sidebar rows: left alone (${r.reason})`);
    return;
  }
  try {
    const backup = `${configPath}.before-prs-rows`;
    if (!fs.existsSync(backup)) fs.copyFileSync(configPath, backup);
    const tmp = `${configPath}.prs-rows.tmp`;
    fs.writeFileSync(tmp, r.text);
    fs.renameSync(tmp, configPath);
    log(`sidebar rows: re-added ${max} PR rows to ${configPath}`);
    reload();
  } catch (e: any) {
    log(`sidebar rows: write failed: ${e?.message}`);
  }
}
