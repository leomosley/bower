import { useState, type FormEvent } from "react";
import { Effect } from "effect";
import { createPlaylist, type Playlist } from "~/lib/api";
import { useWorkspace } from "~/components/workspace";
import { Button } from "~/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "~/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "~/components/ui/field";
import { Input } from "~/components/ui/input";

export function NewPlaylistDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (playlist: Playlist) => void;
}) {
  const { ready } = useWorkspace();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || pending) {
      return;
    }
    setPending(true);
    setError(null);
    try {
      const result = await Effect.runPromise(
        createPlaylist(name).pipe(
          Effect.match({
            onFailure: (error) => ({ error: error.message, playlist: null }),
            onSuccess: (playlist) => ({ error: null, playlist }),
          })
        )
      );
      setPending(false);
      if (result.playlist) {
        onCreated(result.playlist);
        setName("");
        onOpenChange(false);
      } else {
        setError(result.error);
      }
    } catch {
      setPending(false);
      setError("Could not create the playlist. Please try again.");
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        onOpenChange(value);
        if (!value) {
          setError(null);
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New playlist</DialogTitle>
          <DialogDescription>Choose a name for your playlist.</DialogDescription>
        </DialogHeader>
        <form id="new-playlist" onSubmit={submit}>
          <FieldGroup>
            <Field data-invalid={Boolean(error)} data-disabled={pending}>
              <FieldLabel htmlFor="playlist-name">Name</FieldLabel>
              <Input
                id="playlist-name"
                name="name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
                disabled={pending}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? "playlist-name-error" : undefined}
                autoComplete="off"
              />
              {error && <FieldError id="playlist-name-error">{error}</FieldError>}
            </Field>
          </FieldGroup>
        </form>
        <DialogFooter>
          <Button type="submit" form="new-playlist" disabled={pending || !ready}>
            {pending ? "Creating..." : "Create playlist"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
