import type { Clip, Setting, SettingValue } from "@b0wer/contracts";
import { Toggle } from "../../ui/toggle.tsx";
import { ColorInput, Field, SelectInput } from "./fields.tsx";
import { ParamField } from "./param-field.tsx";

export function SettingField({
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
