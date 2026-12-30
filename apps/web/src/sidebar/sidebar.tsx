import type { ProjectSummary } from "@b0wer/contracts";
import { Link, useParams } from "@tanstack/react-router";
import { ChevronDown, PanelLeft, PanelLeftClose, Search, Settings, SquarePen } from "lucide-react";
import { type ComponentType, useState } from "react";
import { useShell } from "../app/shell.ts";
import { useCreateProject } from "../app/use-create-project.ts";
import { buttonClasses } from "../ui/button.tsx";
import { joinClasses } from "../ui/classes.ts";
import { IconButton } from "../ui/icon-button.tsx";
import { FinishedRow, ProjectCard } from "./project-row.tsx";
import { projectsOn } from "./shelves.ts";

function Shelf({
  title,
  projects,
  selectedId,
  Row,
}: {
  title: string;
  projects: ReadonlyArray<ProjectSummary>;
  selectedId: string | undefined;
  Row: ComponentType<{ project: ProjectSummary; isSelected: boolean }>;
}) {
  const [isOpen, setOpen] = useState(false);
  if (projects.length === 0) {
    return null;
  }
  const shown = isOpen ? projects : projects.filter(({ id }) => id === selectedId);
  return (
    <>
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setOpen((open) => !open)}
        className="flex h-8 w-full shrink-0 items-center gap-2 rounded-md px-row text-xs font-medium text-quiet transition-colors hover:bg-hover"
      >
        <span className="flex-1 text-left">{title}</span>
        <span className="tabular-nums">{projects.length}</span>
        <ChevronDown
          size={12}
          aria-hidden="true"
          className={joinClasses("transition-transform", !isOpen && "-rotate-90")}
        />
      </button>
      {shown.map((project) => (
        <Row key={project.id} project={project} isSelected={project.id === selectedId} />
      ))}
    </>
  );
}

function Brand({ isOpen, onToggle }: { isOpen: boolean; onToggle: () => void }) {
  return (
    <div className="relative flex h-topbar shrink-0 items-center gap-3 px-row">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-11 bg-art-base bg-art bg-cover bg-top-left bg-blend-screen mask-b-from-70% mask-b-to-100% [image-rendering:pixelated]" />
      <IconButton
        icon={isOpen ? PanelLeftClose : PanelLeft}
        label={isOpen ? "Collapse sidebar" : "Expand sidebar"}
        variant="art"
        aria-expanded={isOpen}
        onClick={onToggle}
        className="relative"
      />
      {isOpen ? (
        <Link
          to="/"
          aria-label="bower home"
          className="relative font-semibold tracking-tight text-on-art"
        >
          bower
        </Link>
      ) : null}
    </div>
  );
}

export function Sidebar({ isOpen, onToggle }: { isOpen: boolean; onToggle: () => void }) {
  const projects = useShell((shell) => shell.projects);
  const { projectId: selectedId } = useParams({ strict: false });
  const [search, setSearch] = useState("");
  const createProject = useCreateProject();
  const wanted = search.trim().toLowerCase();
  const found = projects.filter(({ name }) => name.toLowerCase().includes(wanted));
  return (
    <aside
      aria-label="Projects"
      className={joinClasses(
        "flex min-h-0 shrink-0 flex-col border-r border-line",
        isOpen ? "w-sidebar" : "w-sidebar-closed"
      )}
    >
      <Brand isOpen={isOpen} onToggle={onToggle} />
      <div hidden={!isOpen} className="flex min-h-0 flex-1 flex-col">
        <header className="relative flex items-center gap-1 p-sidebar">
          <label className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-md px-sidebar text-quiet transition-colors focus-within:bg-hover hover:bg-hover">
            <Search size={16} strokeWidth={1.75} aria-hidden="true" />
            <input
              type="search"
              placeholder="Search"
              aria-label="Search projects"
              value={search}
              onChange={({ target }) => setSearch(target.value)}
              className="w-full min-w-0 font-medium text-ink outline-none"
            />
          </label>
          <IconButton icon={SquarePen} label="New project" onClick={createProject} />
        </header>
        <div className="flex min-h-0 flex-1 flex-col gap-px overflow-auto px-sidebar">
          {projectsOn(found, "input").map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              isSelected={project.id === selectedId}
            />
          ))}
          <div className="mt-auto flex flex-col gap-px">
            <Shelf
              title="Working"
              projects={projectsOn(found, "working")}
              selectedId={selectedId}
              Row={ProjectCard}
            />
            <Shelf
              title="Finished"
              projects={projectsOn(found, "finished")}
              selectedId={selectedId}
              Row={FinishedRow}
            />
          </div>
        </div>
      </div>
      <footer className="mt-auto px-row py-sidebar">
        <Link
          to="/settings/agents"
          aria-label="Settings"
          title="Settings"
          className={buttonClasses("plain", "icon", "hover:bg-hover")}
        >
          <Settings size={16} strokeWidth={1.75} aria-hidden="true" />
        </Link>
      </footer>
    </aside>
  );
}
