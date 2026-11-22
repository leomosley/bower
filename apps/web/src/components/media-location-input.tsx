import { useEffect, useState, type ComponentProps } from "react";
import { Effect } from "effect";
import { RotateCcwIcon } from "lucide-react";
import { FieldDescription } from "~/components/ui/field";
import {
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
} from "~/components/ui/input-group";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "~/components/ui/combobox";
import { getDirectorySuggestions } from "~/lib/api";
import { mediaPathSuffix, withHomePrefix } from "~/lib/media-path";

type Props = Omit<ComponentProps<typeof InputGroupInput>, "value" | "onChange" | "list"> & {
  value: string;
  onValueChange: (value: string) => void;
};

export function MediaLocationInput({ value, onValueChange, disabled, ...props }: Props) {
  const [directories, setDirectories] = useState<readonly string[]>([]);
  const [suggestionError, setSuggestionError] = useState<string | null>(null);
  const canonicalizing = !value.startsWith("~/");

  useEffect(() => {
    if (disabled) {
      return;
    }
    const controller = new AbortController();
    setDirectories([]);
    setSuggestionError(null);
    const lookup = Effect.sleep("150 millis").pipe(
      Effect.andThen(getDirectorySuggestions(value)),
      Effect.match({
        onFailure: (error) => setSuggestionError(error.message),
        onSuccess: (result) => {
          if (!value.startsWith("~/")) {
            onValueChange(result.path);
          }
          setDirectories(result.directories);
          setSuggestionError(result.error);
        },
      })
    );
    void Effect.runPromise(lookup, { signal: controller.signal }).catch(() => undefined);
    return () => controller.abort();
  }, [value, onValueChange, disabled]);

  return (
    <>
      <Combobox<string>
        items={directories.map(mediaPathSuffix)}
        filter={null}
        inputValue={mediaPathSuffix(value)}
        onInputValueChange={(suffix, details) => {
          if (details.reason === "input-change") {
            onValueChange(withHomePrefix(suffix));
          }
        }}
        onValueChange={(suffix) => {
          if (suffix !== null) {
            onValueChange(withHomePrefix(suffix));
          }
        }}
        disabled={disabled || canonicalizing}
      >
        <ComboboxInput
          {...props}
          className="w-full has-[>[data-align=inline-start]]:[&>input]:pl-0"
          aria-description="Path relative to the server home directory, ~/"
          onPaste={(event) => {
            const pasted = event.clipboardData.getData("text");
            if (pasted.startsWith("/") || /^[a-zA-Z]:[\\/]/.test(pasted)) {
              event.preventDefault();
              onValueChange(pasted);
            }
          }}
          disabled={disabled || canonicalizing}
          placeholder={canonicalizing ? "Loading location..." : undefined}
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
        >
          <InputGroupAddon>
            <InputGroupText aria-hidden="true">~/</InputGroupText>
          </InputGroupAddon>
          {canonicalizing && suggestionError && (
            <InputGroupAddon align="inline-end">
              <InputGroupButton
                aria-label="Reset to home directory"
                size="icon-xs"
                onClick={() => onValueChange("~/")}
              >
                <RotateCcwIcon />
              </InputGroupButton>
            </InputGroupAddon>
          )}
        </ComboboxInput>
        <ComboboxContent>
          <ComboboxEmpty>No existing folders found. You can enter a new folder name.</ComboboxEmpty>
          <ComboboxList>
            <ComboboxGroup>
              {directories.map((directory) => (
                <ComboboxItem key={directory} value={mediaPathSuffix(directory)}>
                  <span className="truncate">{directory}</span>
                </ComboboxItem>
              ))}
            </ComboboxGroup>
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
      {suggestionError && <FieldDescription role="status">{suggestionError}</FieldDescription>}
    </>
  );
}
