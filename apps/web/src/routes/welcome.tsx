import { createFileRoute } from "@tanstack/react-router";
import { Onboarding } from "~/home/onboarding.tsx";

export const Route = createFileRoute("/welcome")({ component: Onboarding });
