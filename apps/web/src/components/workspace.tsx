import { createContext, useContext, useEffect, useReducer, useState, type ReactNode } from "react";
import { Effect } from "effect";
import { useNavigate, useParams } from "@tanstack/react-router";
import { getSetting, type Setting } from "~/lib/api";

type SetupState =
  | { status: "loading" | "required" }
  | { status: "ready"; setting: Setting }
  | { status: "error"; message: string };

function useWorkspaceState(initialSetting?: Setting) {
  const navigate = useNavigate();
  const params = useParams({ strict: false });
  const selectedPlaylistId = params.playlistId ?? null;
  const [state, setState] = useState<SetupState>(() =>
    initialSetting
      ? initialSetting.mediaLocation
        ? { status: "ready", setting: initialSetting }
        : { status: "required" }
      : { status: "loading" }
  );
  const [attempt, retry] = useReducer((value: number) => value + 1, 0);
  const [view, setView] = useState<"editor" | "settings">("editor");
  const [playlistRevision, refreshPlaylists] = useReducer((value: number) => value + 1, 0);
  const [workingPlaylistIds, setPlaylistWorking] = useReducer(
    (ids: readonly string[], action: { id: string; working: boolean }) =>
      action.working ? [...new Set([...ids, action.id])] : ids.filter((id) => id !== action.id),
    []
  );

  useEffect(() => setView("editor"), [selectedPlaylistId]);

  useEffect(() => {
    const controller = new AbortController();
    void Effect.runPromise(
      getSetting().pipe(
        Effect.match({
          onFailure: (error) => setState({ status: "error", message: error.message }),
          onSuccess: (setting) =>
            setState(setting.mediaLocation ? { status: "ready", setting } : { status: "required" }),
        })
      ),
      { signal: controller.signal }
    ).catch(() => {
      if (!controller.signal.aborted) {
        setState({ status: "error", message: "Could not load settings." });
      }
    });
    return () => controller.abort();
  }, [attempt]);

  return {
    state,
    view,
    selectedPlaylistId,
    playlistRevision,
    refreshPlaylists,
    workingPlaylistIds,
    setPlaylistWorking,
    ready: state.status === "ready",
    retry,
    openSettings: () => setView("settings"),
    closeSettings: () => setView("editor"),
    selectPlaylist: (id: string) => {
      setView("editor");
      void navigate({ to: "/playlist/$playlistId", params: { playlistId: id } });
    },
    completeSetup: (setting: Setting) => {
      if (setting.mediaLocation) {
        setState({ status: "ready", setting });
        setView("editor");
      }
    },
  };
}

const WorkspaceContext = createContext<ReturnType<typeof useWorkspaceState> | null>(null);

export function WorkspaceProvider({
  children,
  initialSetting,
}: {
  children: ReactNode;
  initialSetting?: Setting;
}) {
  return <WorkspaceContext value={useWorkspaceState(initialSetting)}>{children}</WorkspaceContext>;
}

export function useWorkspace() {
  const value = useContext(WorkspaceContext);
  if (!value) {
    throw new Error("WorkspaceProvider is required.");
  }
  return value;
}
