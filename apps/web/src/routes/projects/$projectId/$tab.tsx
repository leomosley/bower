import { TabName } from "@b0wer/contracts";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { Schema } from "effect";
import { ProjectPage } from "~/project/project-page.tsx";

const isTabName = Schema.is(TabName);

const parseTab = (tab: string): TabName => {
  if (!isTabName(tab)) {
    throw notFound();
  }
  return tab;
};

export const Route = createFileRoute("/projects/$projectId/$tab")({
  beforeLoad: ({ params }) => ({ tab: parseTab(params.tab) }),
  component: ProjectRoute,
});

function ProjectRoute() {
  const { projectId } = Route.useParams();
  const { tab } = Route.useRouteContext();
  return <ProjectPage key={projectId} projectId={projectId} tab={tab} />;
}
