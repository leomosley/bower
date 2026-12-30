import { createFileRoute } from "@tanstack/react-router";
import { Onboarding } from "~/home/Onboarding.tsx";

export const Route = createFileRoute("/welcome")({ component: Onboarding });
