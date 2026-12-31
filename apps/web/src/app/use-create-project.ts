import { useNavigate } from "@tanstack/react-router";
import { call } from "./rpc.ts";
import { projectListed } from "./shell.ts";

export const useCreateProject = (): (() => Promise<void>) => {
  const navigate = useNavigate();
  return async () => {
    const created = await call((client) => client.CreateProject({}));
    if (created) {
      await projectListed(created.id);
      await navigate({
        to: "/projects/$projectId/$tab",
        params: { projectId: created.id, tab: "agent" },
      });
    }
  };
};
