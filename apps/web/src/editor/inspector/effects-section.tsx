import type {
  Clip,
  EffectDefinition,
  EffectUse,
  Preset,
  Setting,
  SettingValue,
} from "@b0wer/contracts";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@ui-sdk/react/menu";
import { ChevronUp, Plus, X } from "lucide-react";
import { useShell } from "../../app/shell.ts";
import { useStore } from "../../app/store.ts";
import { buttonClasses } from "../../ui/button.tsx";
import { menuClasses, menuItemClasses } from "../../ui/classes.ts";
import { IconButton } from "../../ui/icon-button.tsx";
import { Toggle } from "../../ui/toggle.tsx";
import { useSession } from "../session.ts";
import { ColorInput, Field, Section, SelectInput } from "./fields.tsx";
import { ParamField } from "./param-field.tsx";
import { PresetMenu } from "./preset-menu.tsx";
import type { ClipEditing } from "./use-clip-draft.ts";

const newId = (): string => crypto.randomUUID().slice(0, 8);

const freshUse = ({ id, settings }: EffectDefinition): EffectUse => ({
  id: newId(),
  effect: id,
  enabled: true,
  settings: Object.fromEntries(
    Object.entries(settings).map(([name, setting]) => [name, setting.default])
  ),
});

const isPreset = ({ content }: Preset, effect: string): boolean =>
  content._tag === "Effect" && content.effect.effect === effect;

function SettingField({
  setting,
  value,
  clip,
  onChange,
  onCommit,
}: {
  setting: Setting;
  value: SettingValue;
  clip: Clip;
  onChange: (value: SettingValue) => void;
  onCommit: (value: SettingValue) => void;
}) {
  const { label } = setting;
  switch (setting.type) {
    case "number":
      return (
        <ParamField
          label={label}
          param={typeof value === "string" || typeof value === "boolean" ? setting.default : value}
          range={setting}
          clip={clip}
          onChange={onChange}
          onCommit={onCommit}
        />
      );
    case "color":
      return (
        <Field label={label}>
          <ColorInput label={label} value={String(value)} onChange={onChange} onCommit={onCommit} />
        </Field>
      );
    case "choice":
      return (
        <Field label={label}>
          <SelectInput
            label={label}
            value={String(value)}
            options={setting.options.map((option) => ({ value: option, name: option }))}
            onChange={onCommit}
          />
        </Field>
      );
    case "toggle":
      return (
        <Field label={label}>
          <Toggle label={label} checked={value === true} onChange={onCommit} />
        </Field>
      );
  }
}

function EffectCard({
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
    <div className="grid gap-2 rounded-lg border border-line bg-raised p-2">
      <header className="flex items-center gap-1">
        <span className="min-w-0 flex-1 truncate">{name}</span>
        {isFirst ? null : (
          <IconButton icon={ChevronUp} size="tiny" label={`Move ${name} up`} onClick={onRaise} />
        )}
        <PresetMenu
          label={`${name} presets`}
          presets={presets.filter((preset) => isPreset(preset, use.effect))}
          content={{ _tag: "Effect", effect: use }}
          onApply={({ content }) =>
            content._tag === "Effect"
              ? onCommit({ ...use, settings: content.effect.settings })
              : undefined
          }
        />
        <IconButton icon={X} size="tiny" label={`Remove ${name}`} onClick={onRemove} />
        <Toggle
          label={`${name} on`}
          checked={use.enabled}
          onChange={(enabled) => onCommit({ ...use, enabled })}
        />
      </header>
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
    </div>
  );
}

function AddEffect({
  definitions,
  onAdd,
}: {
  definitions: ReadonlyArray<EffectDefinition>;
  onAdd: (use: EffectUse) => void;
}) {
  const presets = useShell((shell) => shell.presets);
  return (
    <Menu>
      <MenuTrigger aria-label="Add effect" className={buttonClasses("plain", "tiny")}>
        <Plus size={14} aria-hidden="true" />
      </MenuTrigger>
      <MenuContent align="end" className={menuClasses}>
        {definitions.map((definition) => (
          <MenuItem
            key={definition.id}
            value={definition.id}
            className={menuItemClasses}
            onSelect={() => onAdd(freshUse(definition))}
          >
            {definition.name}
          </MenuItem>
        ))}
        {presets.some(({ content }) => content._tag === "Effect") ? (
          <MenuSeparator className="my-1 h-px bg-line" />
        ) : null}
        {presets.map(({ id, name, content }) =>
          content._tag === "Effect" ? (
            <MenuItem
              key={id}
              value={id}
              className={menuItemClasses}
              onSelect={() => onAdd({ ...content.effect, id: newId() })}
            >
              {name}
            </MenuItem>
          ) : null
        )}
      </MenuContent>
    </Menu>
  );
}

export function EffectsSection({ editing: { clip, change, commit } }: { editing: ClipEditing }) {
  const session = useSession();
  const definitions = useStore(session.effects, (effects) => effects);
  const { effects } = clip;
  const replaced = (next: EffectUse) => effects.map((use) => (use.id === next.id ? next : use));
  const raised = (index: number) => {
    const moved = effects[index];
    const without = effects.filter((_, other) => other !== index);
    return moved ? without.toSpliced(index - 1, 0, moved) : effects;
  };
  return (
    <Section
      title="Effects"
      actions={
        <AddEffect
          definitions={definitions}
          onAdd={(use) => commit({ effects: [...effects, use] })}
        />
      }
    >
      {effects.length === 0 ? <p className="text-xs text-quiet">No effects yet</p> : null}
      {effects.map((use, index) => (
        <EffectCard
          key={use.id}
          use={use}
          definition={definitions.find(({ id }) => id === use.effect)}
          clip={clip}
          isFirst={index === 0}
          onChange={(next) => change({ effects: replaced(next) })}
          onCommit={(next) => commit({ effects: replaced(next) })}
          onRaise={() => commit({ effects: raised(index) })}
          onRemove={() => commit({ effects: effects.filter(({ id }) => id !== use.id) })}
        />
      ))}
    </Section>
  );
}
