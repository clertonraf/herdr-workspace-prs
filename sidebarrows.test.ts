import { describe, expect, it } from "bun:test";
import { ensureRows, MARKER_START, MARKER_END } from "./sidebarrows.ts";

const spaces = (rows: string) => `[ui]\nsidebar_width = 32\n\n[ui.sidebar.spaces]\nrow_gap = 0\nrows = [\n${rows}\n]\n`;
const names = `  [\n    { token = "$space_label" }\n  ]`;

describe("ensureRows", () => {
  it("adds one row per slot inside the spaces rows array, and the result still parses", () => {
    const r = ensureRows(spaces(names), 7);
    expect(r.changed).toBe(true);
    const parsed = Bun.TOML.parse(r.text) as any;
    expect(parsed.ui.sidebar.spaces.rows.length).toBe(1 + 7);
    expect(r.text).toContain(MARKER_START);
    expect(r.text).toContain(MARKER_END);
    expect(r.text).toContain("$pr_7_num");
    expect(r.text).not.toContain("$pr_8_num");
  });

  it("is idempotent: a second call changes nothing", () => {
    const once = ensureRows(spaces(names), 7).text;
    const twice = ensureRows(once, 7);
    expect(twice.changed).toBe(false);
    expect(twice.text).toBe(once);
  });

  it("adds the comma after the last element when it has none", () => {
    const r = ensureRows(spaces(names), 2);
    expect((Bun.TOML.parse(r.text) as any).ui.sidebar.spaces.rows.length).toBe(3);
  });

  it("works when the last element already ends with a comma", () => {
    const r = ensureRows(spaces(names + ","), 2);
    expect((Bun.TOML.parse(r.text) as any).ui.sidebar.spaces.rows.length).toBe(3);
  });

  it("is not fooled by brackets and hashes inside strings or comments", () => {
    const tricky = `  [\n    { token = "]#[" }\n  ], # a comment with ] in it\n  [\n    { token = "$space_label" }\n  ]`;
    const r = ensureRows(spaces(tricky), 1);
    expect((Bun.TOML.parse(r.text) as any).ui.sidebar.spaces.rows.length).toBe(3);
  });

  it("leaves other sections' arrays alone", () => {
    const toml = `[ui.sidebar.agents]\nrows = [[{ token = "a" }]]\n\n${spaces(names)}`;
    const r = ensureRows(toml, 2);
    const parsed = Bun.TOML.parse(r.text) as any;
    expect(parsed.ui.sidebar.agents.rows.length).toBe(1);
    expect(parsed.ui.sidebar.spaces.rows.length).toBe(3);
  });

  it("does nothing, with a reason, when there is no [ui.sidebar.spaces] rows array", () => {
    const r = ensureRows("[ui]\nsidebar_width = 32\n", 7);
    expect(r.changed).toBe(false);
    expect(r.reason).toMatch(/no \[ui\.sidebar\.spaces\] rows/);
  });

  it("treats the marker as the whole answer: it does not re-add rows it finds marked", () => {
    const marked = spaces(`${names},\n  ${MARKER_START}\n  [{ token = "$pr_1_num" }],\n  ${MARKER_END}`);
    expect(ensureRows(marked, 7).changed).toBe(false);
  });
});
