import { useEffect, useState } from "react";
import { Effect, Schedule } from "effect";
import { getServerHealth } from "~/lib/api";

type Connection = "connecting" | "connected" | "unhealthy" | "unavailable";

const labels: Record<Connection, string> = {
  connecting: "Connecting to server…",
  connected: "Server connected",
  unhealthy: "Database unavailable",
  unavailable: "Server unavailable",
};

export function ServerStatus() {
  const [connection, setConnection] = useState<Connection>("connecting");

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

  return (
    <p role="status" className="px-2 text-xs text-muted-foreground">
      {labels[connection]}
    </p>
  );
}
