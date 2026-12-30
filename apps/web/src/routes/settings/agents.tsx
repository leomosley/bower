import { createFileRoute } from "@tanstack/react-router";
import { SettingsPage } from "~/settings/SettingsPage.tsx";

export const Route = createFileRoute("/settings/agents")({
  component: () => <SettingsPage section="agents" />,
});
