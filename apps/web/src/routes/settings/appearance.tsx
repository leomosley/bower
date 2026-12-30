import { createFileRoute } from "@tanstack/react-router";
import { SettingsPage } from "~/settings/SettingsPage.tsx";

export const Route = createFileRoute("/settings/appearance")({
  component: () => <SettingsPage section="appearance" />,
});
