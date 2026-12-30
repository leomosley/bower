import type { Preset, PresetContent } from "@b0wer/contracts";
import { Popover, PopoverContent, PopoverTrigger } from "@ui-sdk/react/popover";
import { Bookmark, X } from "lucide-react";
import { type FormEvent, useState } from "react";
import { call } from "../../app/rpc.ts";
import { Button, buttonClasses } from "../../ui/button.tsx";
import { IconButton } from "../../ui/icon-button.tsx";
import { inputClasses } from "./fields.tsx";

export function PresetMenu({
  label,
  presets,
  content,
  onApply,
}: {
  label: string;
  presets: ReadonlyArray<Preset>;
  content: PresetContent;
  onApply: (preset: Preset) => void;
}) {
  const [name, setName] = useState("");
  const save = async (event: FormEvent) => {
    event.preventDefault();
    await call((client) => client.SavePreset({ name: name.trim(), content }));
    setName("");
  };
  return (
    <Popover>
      <PopoverTrigger aria-label={label} title={label} className={buttonClasses("plain", "tiny")}>
        <Bookmark size={14} strokeWidth={1.75} aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent
        align="end"
        aria-label={label}
        className="z-50 grid w-60 gap-2 rounded-lg border border-line bg-floating p-2 text-ink shadow-lg outline-none"
      >
        {presets.map((preset) => (
          <div key={preset.id} className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onApply(preset)}
              className="h-7 min-w-0 flex-1 truncate rounded-md px-2 text-left transition-colors hover:bg-hover"
            >
              {preset.name}
            </button>
            <IconButton
              icon={X}
              size="tiny"
              label={`Delete ${preset.name}`}
              onClick={() => call((client) => client.RemovePreset({ presetId: preset.id }))}
            />
          </div>
        ))}
        <form onSubmit={save} className="flex gap-1">
          <input
            aria-label="Preset name"
            placeholder="Save this look as"
            value={name}
            onChange={({ target }) => setName(target.value)}
            className={inputClasses}
          />
          <Button type="submit" size="small" disabled={name.trim() === ""}>
            Save
          </Button>
        </form>
      </PopoverContent>
    </Popover>
  );
}
