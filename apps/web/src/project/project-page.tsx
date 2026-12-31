import type { ProjectSummary, TabName } from "@b0wer/contracts";
import { Navigate } from "@tanstack/react-router";
import { PanelRight } from "lucide-react";
import { useEffect } from "react";
import { ProjectStateContext, useProjectStore } from "../app/project-state.ts";
import { call } from "../app/rpc.ts";
import { useProject } from "../app/shell.ts";
import { ExportButton } from "../exports/export-button.tsx";
import { MediaSidebar } from "../media/media-sidebar.tsx";
import { IconButton } from "../ui/icon-button.tsx";
import { MissingProject } from "./missing-project.tsx";
import { Panes } from "./panes.tsx";
import { ProjectTitle } from "./project-title.tsx";
import { openTab } from "./tab-layout.ts";
import { useLayout } from "./use-layout.ts";
import { useTabs } from "./use-tabs.ts";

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

const headerClasses = "flex h-topbar shrink-0 items-center gap-3 px-3";

function ProjectBody({ project, tab }: { project: ProjectSummary; tab: TabName }) {
  const tabs = useTabs(project);
  const [layout, setLayout] = useLayout(project, tab, tabs);
  return (
    <>
      <header className={headerClasses}>
        <ProjectTitle project={project} />
        <ExportButton
          project={project}
          onOpenExports={() => setLayout(openTab(layout, "export"))}
        />
      </header>
      <div className="relative flex min-h-0 flex-1">
        <Panes project={project} tabs={tabs} layout={layout} onLayout={setLayout} />
        {layout.mediaOpen ? <MediaSidebar project={project} /> : null}
        <div className="absolute top-0 right-0 flex h-tab-strip items-center pr-row">
          <IconButton
            icon={PanelRight}
            label={layout.mediaOpen ? "Close media" : "Open media"}
            variant="subtle"
            size="tiny"
            aria-expanded={layout.mediaOpen}
            onClick={() => setLayout({ ...layout, mediaOpen: !layout.mediaOpen })}
          />
        </div>
      </div>
    </>
  );
}

function OpenProject({ project, tab }: { project: ProjectSummary; tab: TabName }) {
  const store = useProjectStore(project.id);
  return (
    <ProjectStateContext value={store}>
      <ProjectBody project={project} tab={tab} />
    </ProjectStateContext>
  );
}

function ProjectView({ project, tab }: { project: ProjectSummary; tab: TabName }) {
  const { missing, path } = project;
  useMarkSeen(project);
  return (
    <main className="flex min-w-0 flex-1 flex-col">
      {missing ? (
        <>
          <header className={headerClasses}>
            <ProjectTitle project={project} />
          </header>
          <MissingProject project={project} />
        </>
      ) : (
        <OpenProject key={path} project={project} tab={tab} />
      )}
    </main>
  );
}

export function ProjectPage({ projectId, tab }: { projectId: string; tab: TabName }) {
  const project = useProject(projectId);
  return project ? <ProjectView project={project} tab={tab} /> : <Navigate to="/" replace />;
}
