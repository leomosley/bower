import { MediaSetup, SetupFrame } from "~/components/media-setup";
import { useWorkspace } from "~/components/workspace";
import { Button } from "~/components/ui/button";
import { FieldError } from "~/components/ui/field";
import { NoPlaylistSelected, PlaylistEditor } from "~/components/playlist-editor";

export function WorkspacePage() {
  const workspace = useWorkspace();
  const { state } = workspace;
  return (
    <main
      aria-label={
        state.status === "ready" && workspace.view === "editor" ? "Playlist editor" : "Settings"
      }
      className="flex min-h-0 flex-1 flex-col"
    >
      {state.status === "loading" && (
        <SetupFrame>
          <p role="status" className="text-sm text-muted-foreground">
            Loading settings...
          </p>
        </SetupFrame>
      )}
      {state.status === "error" && (
        <SetupFrame>
          <FieldError>{state.message}</FieldError>
          <Button variant="outline" onClick={workspace.retry}>
            Try again
          </Button>
        </SetupFrame>
      )}
      {(state.status === "required" ||
        (state.status === "ready" && workspace.view === "settings")) && (
        <MediaSetup
          key={state.status === "ready" ? state.setting.mediaLocation : "initial"}
          initialLocation={
            state.status === "ready" ? (state.setting.mediaLocation ?? undefined) : undefined
          }
          onComplete={workspace.completeSetup}
          onCancel={state.status === "ready" ? workspace.closeSettings : undefined}
        />
      )}
      {state.status === "ready" &&
        workspace.view === "editor" &&
        (workspace.selectedPlaylistId ? (
          <PlaylistEditor key={workspace.selectedPlaylistId} id={workspace.selectedPlaylistId} />
        ) : (
          <NoPlaylistSelected />
        ))}
    </main>
  );
}
