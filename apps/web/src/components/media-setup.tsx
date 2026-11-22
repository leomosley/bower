import { useState, type FormEvent, type ReactNode } from "react";
import { Effect } from "effect";
import { Button } from "~/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "~/components/ui/field";
import { MediaLocationInput } from "~/components/media-location-input";
import { saveMediaLocation, type Setting } from "~/lib/api";

export function SetupFrame({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 items-center justify-center p-6">
      <section aria-label="Application setup" className="flex w-full max-w-md flex-col gap-6">
        {children}
      </section>
    </div>
  );
}

export function MediaSetup({
  onComplete,
  initialLocation = "~/bower",
  onCancel,
}: {
  onComplete: (setting: Setting) => void;
  initialLocation?: string;
  onCancel?: () => void;
}) {
  const [location, setLocation] = useState(initialLocation);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) {
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const result = await Effect.runPromise(
        saveMediaLocation(location).pipe(
          Effect.match({
            onFailure: (error) => ({ error: error.message, setting: null }),
            onSuccess: (setting) => ({ error: null, setting }),
          })
        )
      );
      setSaving(false);
      if (result.setting?.mediaLocation) {
        onComplete(result.setting);
      } else {
        setError(result.error ?? "Choose a media location before continuing.");
      }
    } catch {
      setSaving(false);
      setError("Could not save the media location. Please try again.");
    }
  }

  return (
    <SetupFrame>
      <div className="flex flex-col gap-2">
        <h1 className="text-xl font-medium">Choose your media location</h1>
        <p className="text-sm text-muted-foreground">
          Songs, visuals, and rendered videos will be stored here.
        </p>
      </div>
      <form onSubmit={submit}>
        <FieldGroup>
          <Field data-invalid={Boolean(error)} data-disabled={saving}>
            <FieldLabel htmlFor="media-location">Media location</FieldLabel>
            <MediaLocationInput
              id="media-location"
              name="mediaLocation"
              value={location}
              onValueChange={setLocation}
              disabled={saving}
              aria-invalid={Boolean(error)}
              aria-describedby={
                error ? "media-location-help media-location-error" : "media-location-help"
              }
            />
            <FieldDescription id="media-location-help">
              Paths start at ~/ on the machine running bower. Existing folders are suggested as you
              type. New folders are created when you save.
            </FieldDescription>
            {error && <FieldError id="media-location-error">{error}</FieldError>}
          </Field>
          <Field orientation="horizontal">
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : onCancel ? "Save" : "Continue"}
            </Button>
            {onCancel && (
              <Button type="button" variant="ghost" disabled={saving} onClick={onCancel}>
                Cancel
              </Button>
            )}
          </Field>
        </FieldGroup>
      </form>
    </SetupFrame>
  );
}
