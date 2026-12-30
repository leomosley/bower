import type { Layout, ProjectSummary, TabName } from "@b0wer/contracts";
import { Navigate } from "@tanstack/react-router";
import { PanelRight } from "lucide-react";
import { useEffect } from "react";
import { ProjectStateContext, useProjectStore } from "../app/project-state.ts";
import { call } from "../app/rpc.ts";
import { useProject } from "../app/shell.ts";
import { MediaSidebar } from "../media/media-sidebar.tsx";
import { IconButton } from "../ui/icon-button.tsx";
import { MissingProject } from "./missing-project.tsx";
import { Panes } from "./panes.tsx";
import { ProjectTitle } from "./project-title.tsx";
import { useLayout } from "./use-layout.ts";

const useMarkSeen = (project: ProjectSummary): void => {
  const { id, notice } = project;
  useEffect(() => {
    const isNews = notice === "ready" || notice === "failed";
    const mark = () => {
      if (isNews && document.visibilityState === "visible") {
        void call((client) => client.MarkSeen({ projectId: id }));
      }
    };
    mark();
    document.addEventListener("visibilitychange", mark);
    return () => document.removeEventListener("visibilitychange", mark);
  }, [id, notice]);
};

function OpenProject({
  project,
  layout,
  onLayout,
}: {
  project: ProjectSummary;
  layout: Layout;
  onLayout: (layout: Layout) => void;
}) {
  const store = useProjectStore(project.id);
  return (
    <ProjectStateContext value={store}>
      <div className="flex min-h-0 flex-1">
        <Panes project={project} layout={layout} onLayout={onLayout} />
        {layout.mediaOpen ? <MediaSidebar project={project} /> : null}
      </div>
    </ProjectStateContext>
  );
}

function ProjectView({ project, tab }: { project: ProjectSummary; tab: TabName }) {
  const { missing, path } = project;
  const [layout, setLayout] = useLayout(project, tab);
  useMarkSeen(project);
  return (
    <main className="flex min-w-0 flex-1 flex-col">
      <header className="flex h-topbar shrink-0 items-center gap-3 border-b border-line pr-5 pl-5 transition-[padding] group-data-[sidebar=closed]/workspace:pl-topbar">
        <ProjectTitle project={project} />
        <span className="flex-1" />
        <IconButton
          icon={PanelRight}
          label="Media"
          aria-expanded={layout.mediaOpen}
          onClick={() => setLayout({ ...layout, mediaOpen: !layout.mediaOpen })}
        />
      </header>
      {missing ? (
        <MissingProject project={project} />
      ) : (
        <OpenProject key={path} project={project} layout={layout} onLayout={setLayout} />
      )}
    </main>
  );
}

export function ProjectPage({ projectId, tab }: { projectId: string; tab: TabName }) {
  const project = useProject(projectId);
  return project ? <ProjectView project={project} tab={tab} /> : <Navigate to="/" replace />;
}
