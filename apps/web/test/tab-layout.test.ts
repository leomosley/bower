import { defaultLayout, type Layout, type TabName } from "@b0wer/contracts";
import { expect, test } from "bun:test";
import { layoutFor, moveTab, openTab, panesOf } from "../src/project/tab-layout.ts";

const two: ReadonlyArray<TabName> = ["agent", "editing"];
const three: ReadonlyArray<TabName> = ["agent", "editing", "export"];
const split: Layout = { ...defaultLayout, split: { order: ["agent", "editing"], ratio: 40 } };

const tabsIn = (layout: Layout, tabs = three) =>
  panesOf(layout, tabs).map((pane) => ({ tabs: pane.tabs, shown: pane.shown }));

test("a third tab joins one side of a split and opens there", () => {
  expect(tabsIn(split)).toEqual([
    { tabs: ["agent"], shown: "agent" },
    { tabs: ["editing", "export"], shown: "editing" },
  ]);
  expect(tabsIn(openTab(split, "export"))).toEqual([
    { tabs: ["agent"], shown: "agent" },
    { tabs: ["editing", "export"], shown: "export" },
  ]);
});

test("a tab can move across a split, and moving the last one joins it", () => {
  const moved = moveTab(split, "export", "left", three);
  expect(tabsIn(moved)).toEqual([
    { tabs: ["agent", "export"], shown: "export" },
    { tabs: ["editing"], shown: "editing" },
  ]);
  expect(moveTab(moved, "editing", "left", three)).toMatchObject({
    split: null,
    activeTab: "editing",
  });
});

test("splitting keeps the other tabs together on the other side", () => {
  const layout = moveTab({ ...defaultLayout, activeTab: "export" }, "export", "left", three);
  expect(tabsIn(layout)).toEqual([
    { tabs: ["export"], shown: "export" },
    { tabs: ["agent", "editing"], shown: "agent" },
  ]);
});

test("a split survives the export tab going away when its side has another tab", () => {
  expect(tabsIn(layoutFor(openTab(split, "export"), "export", two), two)).toEqual([
    { tabs: ["agent"], shown: "agent" },
    { tabs: ["editing"], shown: "editing" },
  ]);
  const alone = moveTab(defaultLayout, "export", "right", three);
  expect(layoutFor(alone, "export", two)).toMatchObject({ split: null, activeTab: "editing" });
});
