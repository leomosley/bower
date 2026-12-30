import type { Layout, ProjectSummary, TabName } from "@b0wer/contracts";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { call } from "../app/rpc.ts";

export const useLayout = (
  { id: projectId, layout: saved }: ProjectSummary,
  tab: TabName
): readonly [Layout, (layout: Layout) => void] => {
  const navigate = useNavigate();
  const [shown, setShown] = useState(saved);
  const layout: Layout = { ...shown, activeTab: tab };
  const save = (next: Layout) =>
    void call((client) => client.SetLayout({ projectId, layout: next }));

  useEffect(() => {
    if (saved.activeTab !== tab) {
      save(layout);
    }
  }, [tab]);

  const change = (next: Layout) => {
    setShown(next);
    if (next.activeTab === tab) {
      save(next);
      return;
    }
    void navigate({
      to: "/projects/$projectId/$tab",
      params: { projectId, tab: next.activeTab },
    });
  };
  return [layout, change];
};
