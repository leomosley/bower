import type { Clip, EffectDefinition, EffectUse, Preset, SettingValue } from "@b0wer/contracts";
import { ArrowUp, ChevronRight, Eye, EyeOff, Trash2 } from "lucide-react";
import { useShell } from "../../app/shell.ts";
import { joinClasses } from "../../ui/classes.ts";
import { IconButton } from "../../ui/icon-button.tsx";
import { EffectPicture } from "./effect-gallery.tsx";
import { PresetMenu } from "./preset-menu.tsx";
import { SettingField } from "./setting-field.tsx";

const isPresetFor = ({ content }: Preset, effect: string): boolean =>
  content._tag === "Effect" && content.effect.effect === effect;

function EffectSettings({
  use,
  definition,
  clip,
  isFirst,
  onChange,
  onCommit,
  onRaise,
  onRemove,
}: {
  use: EffectUse;
  definition: EffectDefinition | undefined;
  clip: Clip;
  isFirst: boolean;
  onChange: (use: EffectUse) => void;
  onCommit: (use: EffectUse) => void;
  onRaise: () => void;
  onRemove: () => void;
}) {
  const presets = useShell((shell) => shell.presets);
  const name = definition?.name ?? use.effect;
  const withSetting = (setting: string, value: SettingValue): EffectUse => ({
    ...use,
    settings: { ...use.settings, [setting]: value },
  });
  return (
    <div className="grid gap-1.5 px-2 pb-2">
      {Object.entries(definition?.settings ?? {}).map(([setting, details]) => (
        <SettingField
          key={setting}
          setting={details}
          value={use.settings[setting] ?? details.default}
          clip={clip}
          onChange={(value) => onChange(withSetting(setting, value))}
          onCommit={(value) => onCommit(withSetting(setting, value))}
        />
      ))}
      <footer className="flex items-center gap-1 pt-1 text-quiet">
        <PresetMenu
          label={`${name} presets`}
          presets={presets.filter((preset) => isPresetFor(preset, use.effect))}
          content={{ _tag: "Effect", effect: use }}
          onApply={({ content }) =>
            content._tag === "Effect"
              ? onCommit({ ...use, settings: content.effect.settings })
              : undefined
          }
        />
        <IconButton
          icon={ArrowUp}
          size="tiny"
          label={`Move ${name} up`}
          disabled={isFirst}
          onClick={onRaise}
        />
        <span className="flex-1" />
        <IconButton icon={Trash2} size="tiny" label={`Remove ${name}`} onClick={onRemove} />
      </footer>
    </div>
  );
}

export function EffectCard({
  use,
  definition,
  picture,
  isOpen,
  onOpen,
  onCommit,
  ...settings
}: {
  use: EffectUse;
  definition: EffectDefinition | undefined;
  clip: Clip;
  picture: string | undefined;
  isFirst: boolean;
  isOpen: boolean;
  onOpen: () => void;
  onChange: (use: EffectUse) => void;
  onCommit: (use: EffectUse) => void;
  onRaise: () => void;
  onRemove: () => void;
}) {
  const name = definition?.name ?? use.effect;
  return (
    <li className="grid gap-1 rounded-lg bg-lane">
      <div className="flex items-center gap-1 pr-1.5">
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={onOpen}
          className={joinClasses(
            "flex min-w-0 flex-1 items-center gap-2 p-1.5 text-left",
            !use.enabled && "opacity-50"
          )}
        >
          <EffectPicture
            {...(picture ? { picture } : {})}
            className="h-7 w-9 shrink-0 rounded-sm"
          />
          <span className="min-w-0 truncate">{name}</span>
          <ChevronRight
            size={12}
            aria-hidden="true"
            className={joinClasses("shrink-0 text-dim transition-transform", isOpen && "rotate-90")}
          />
        </button>
        <IconButton
          icon={use.enabled ? Eye : EyeOff}
          size="tiny"
          label={use.enabled ? `Turn ${name} off` : `Turn ${name} on`}
          className="text-quiet"
          onClick={() => onCommit({ ...use, enabled: !use.enabled })}
        />
      </div>
      {isOpen ? (
        <EffectSettings use={use} definition={definition} onCommit={onCommit} {...settings} />
      ) : null}
    </li>
  );
}
