import type { NewProject } from "@b0wer/contracts";
import { useNavigate } from "@tanstack/react-router";
import { call } from "./rpc.ts";
import { projectListed } from "./shell.ts";

export const useCreateProject = (): ((wanted?: NewProject) => Promise<void>) => {
  const navigate = useNavigate();
  return async (wanted = {}) => {
    const created = await call((client) => client.CreateProject(wanted));
    if (created) {
      await projectListed(created.id);
      await navigate({
        to: "/projects/$projectId/$tab",
        params: { projectId: created.id, tab: "agent" },
      });
    }
  };
};
