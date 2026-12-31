import type { Layout, Side, TabName } from "@b0wer/contracts";

type Tabs = ReadonlyArray<TabName>;
type Split = NonNullable<Layout["split"]>;

export interface Pane {
  readonly side: Side;
  readonly tabs: Tabs;
  readonly shown: TabName;
}

const opposite = (side: Side): Side => (side === "left" ? "right" : "left");

const hiddenSideOf = ({ hiddenSide }: Split): Side => hiddenSide ?? "right";

const withShown = ({ order: [left, right] }: Split, side: Side, tab: TabName): Split["order"] =>
  side === "left" ? [tab, right] : [left, tab];

const paneOn = (split: Split, side: Side, tabs: Tabs): Pane => {
  const shown = split.order[side === "left" ? 0 : 1];
  const isHere = (tab: TabName) =>
    split.order.includes(tab) ? tab === shown : hiddenSideOf(split) === side;
  return { side, shown, tabs: tabs.filter(isHere) };
};

export const panesOf = ({ split, activeTab }: Layout, tabs: Tabs): ReadonlyArray<Pane> =>
  split
    ? [paneOn(split, "left", tabs), paneOn(split, "right", tabs)]
    : [{ side: "left", tabs, shown: activeTab }];

export const openTab = (layout: Layout, tab: TabName): Layout => {
  const { split } = layout;
  if (!split || split.order.includes(tab)) {
    return { ...layout, activeTab: tab };
  }
  return {
    ...layout,
    activeTab: tab,
    split: { ...split, order: withShown(split, hiddenSideOf(split), tab) },
  };
};

export const withoutMissingTabs = (layout: Layout, tabs: Tabs): Layout => {
  const { split } = layout;
  const emptied = split
    ? panesOf(layout, tabs).find(({ shown }) => !tabs.includes(shown))
    : undefined;
  if (!split || !emptied) {
    return layout;
  }
  const [next] = emptied.tabs;
  return {
    ...layout,
    split: next ? { ...split, order: withShown(split, emptied.side, next) } : null,
  };
};

export const layoutFor = (saved: Layout, tab: TabName, tabs: Tabs): Layout => {
  const layout = withoutMissingTabs(saved, tabs);
  return openTab(layout, tabs.includes(tab) ? tab : (layout.split?.order[0] ?? "editing"));
};

export const joinTabs = (layout: Layout, tab: TabName): Layout => ({
  ...layout,
  split: null,
  activeTab: tab,
});

const splitWith = (layout: Layout, tab: TabName, side: Side, tabs: Tabs): Layout => {
  const others = tabs.filter((other) => other !== tab);
  const beside = others.includes(layout.activeTab) ? layout.activeTab : others[0];
  return beside
    ? {
        ...layout,
        split: {
          order: side === "left" ? [tab, beside] : [beside, tab],
          ratio: 50,
          hiddenSide: opposite(side),
        },
      }
    : layout;
};

export const moveTab = (layout: Layout, tab: TabName, side: Side, tabs: Tabs): Layout => {
  const { split } = layout;
  if (!split) {
    return splitWith(layout, tab, side, tabs);
  }
  const from = panesOf(layout, tabs).find((pane) => pane.tabs.includes(tab));
  const left = from?.tabs.find((other) => other !== tab);
  if (!from || from.side === side) {
    return layout;
  }
  if (!left) {
    return joinTabs(layout, tab);
  }
  return {
    ...layout,
    activeTab: tab,
    split: {
      ...split,
      order: side === "left" ? [tab, left] : [left, tab],
      hiddenSide: side,
    },
  };
};
