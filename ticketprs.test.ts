import { describe, expect, it } from "bun:test";
import { openPrsForTicket } from "./ticketprs.ts";

const pr = (number: number, headRefName: string, state = "OPEN") => ({ number, headRefName, state });

describe("openPrsForTicket", () => {
  it("keeps open PRs whose head branch contains the ticket id, case-insensitively, newest first", () => {
    const list = [pr(1, "ab-5507-engine-hooks"), pr(2, "AB-5507-timeline-panel"), pr(3, "ab-5999-other")];
    expect(openPrsForTicket(list, "ab-5507").map((p) => p.number)).toEqual([2, 1]);
  });
  it("drops closed and merged PRs", () => {
    expect(openPrsForTicket([pr(1, "ab-5507-a", "CLOSED"), pr(2, "ab-5507-b", "MERGED")], "ab-5507")).toEqual([]);
  });
  it("does not match a longer ticket number that merely starts with the id", () => {
    expect(openPrsForTicket([pr(1, "ab-55070-x"), pr(2, "ab-5507")], "ab-5507").map((p) => p.number)).toEqual([2]);
  });
});
