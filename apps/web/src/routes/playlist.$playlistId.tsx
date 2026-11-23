import { createFileRoute, notFound } from "@tanstack/react-router";
import { WorkspacePage } from "~/components/workspace-page";

export const Route = createFileRoute("/playlist/$playlistId")({
  beforeLoad: ({ params }) => {
    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(params.playlistId)
    ) {
      throw notFound();
    }
  },
  component: WorkspacePage,
});
