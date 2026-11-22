import { useEffect, useState } from "react";
import { Effect, Schedule } from "effect";
import { ServerIcon, ServerCrashIcon, ServerOffIcon } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "~/components/ui/tooltip";
import { getServerHealth } from "~/lib/api";
import { cn } from "~/lib/utils";

type Connection = "checking" | "connected" | "unhealthy" | "unavailable";

const labels: Record<Connection, string> = {
  checking: "Checking server connection",
  connected: "Server connected",
  unhealthy: "Server connected, database unavailable",
  unavailable: "Server unavailable",
};

export function ServerConnectivity() {
  const [connection, setConnection] = useState<Connection>("checking");
  useEffect(() => {
    const controller = new AbortController();
    const probe = getServerHealth().pipe(
      Effect.map((health): Connection => (health.healthy ? "connected" : "unhealthy")),
      Effect.catch(() => Effect.succeed<Connection>("unavailable")),
      Effect.tap((status) => Effect.sync(() => setConnection(status))),
      Effect.repeat(Schedule.spaced("5 seconds"))
    );
    void Effect.runPromise(probe, { signal: controller.signal }).catch(() => undefined);
    return () => controller.abort();
  }, []);
  const Icon =
    connection === "unavailable"
      ? ServerOffIcon
      : connection === "unhealthy"
        ? ServerCrashIcon
        : ServerIcon;
  const label = labels[connection];

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span
            role="status"
            tabIndex={0}
            aria-label={label}
            data-connection={connection}
            className={cn(
              "inline-flex size-7 items-center justify-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring",
              {
                "text-success": connection === "connected",
                "text-destructive": connection === "unhealthy" || connection === "unavailable",
                "text-muted-foreground": connection === "checking",
              }
            )}
          />
        }
      >
        <Icon className="size-4" aria-hidden="true" />
        <span className="sr-only">{label}</span>
      </TooltipTrigger>
      <TooltipContent side="top">{label}</TooltipContent>
    </Tooltip>
  );
}
