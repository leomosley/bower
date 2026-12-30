import type { Theme } from "@b0wer/contracts";
import { call } from "../app/rpc.ts";
import { useShell } from "../app/shell.ts";
import { Choices } from "../ui/choices.tsx";

const themes: ReadonlyArray<{ value: Theme; name: string }> = [
  { value: "system", name: "System" },
  { value: "light", name: "Light" },
  { value: "dark", name: "Dark" },
];

export function AppearanceSettings() {
  const theme = useShell((shell) => shell.theme);
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
      <span className="font-medium">Theme</span>
      <Choices
        label="Theme"
        options={themes}
        value={theme}
        onChange={(next) => call((client) => client.SetTheme({ theme: next }))}
      />
    </div>
  );
}
