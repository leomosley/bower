import { createFileRoute, Navigate } from "@tanstack/react-router";
import { useProject } from "~/app/shell.ts";

export const Route = createFileRoute("/projects/$projectId/")({ component: RememberedTab });

function RememberedTab() {
  const { projectId } = Route.useParams();
  const project = useProject(projectId);
  return project ? (
    <Navigate
      to="/projects/$projectId/$tab"
      params={{ projectId, tab: project.layout.activeTab }}
      replace
    />
  ) : (
    <Navigate to="/" replace />
  );
}
