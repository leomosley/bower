import { Switch, SwitchThumb } from "@ui-sdk/react/switch";

export function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <Switch
      aria-label={label}
      checked={checked}
      onCheckedChange={onChange}
      className="flex h-[18px] w-[30px] shrink-0 items-center rounded-full bg-edge transition-colors data-checked:bg-accent"
    >
      <SwitchThumb className="block size-3.5 rounded-full bg-knob translate-x-0.5 transition-transform data-checked:translate-x-3.5" />
    </Switch>
  );
}
