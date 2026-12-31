import { type KeyboardEvent, useState } from "react";

const nameKey = (name: string): string => name.trim().toLowerCase();

export function NameField({
  label,
  name,
  otherNames,
  takenMessage,
  onRename,
}: {
  label: string;
  name: string;
  otherNames: ReadonlyArray<string>;
  takenMessage: string;
  onRename: (name: string) => void;
}) {
  const [typed, setTyped] = useState<string | null>(null);
  const isTaken = typed !== null && otherNames.some((other) => nameKey(other) === nameKey(typed));

  const leave = () => {
    const next = typed?.trim() ?? "";
    setTyped(null);
    if (next !== "" && next !== name && !isTaken) {
      onRename(next);
    }
  };
  const handleKey = ({ key, currentTarget }: KeyboardEvent<HTMLInputElement>) => {
    if (key === "Enter" && !isTaken) {
      currentTarget.blur();
    }
    if (key === "Escape") {
      setTyped(null);
      requestAnimationFrame(() => currentTarget.blur());
    }
  };

  return (
    <>
      <input
        aria-label={label}
        aria-invalid={isTaken}
        value={typed ?? name}
        onFocus={() => setTyped(name)}
        onChange={({ target }) => setTyped(target.value)}
        onBlur={leave}
        onKeyDown={handleKey}
        className="field-sizing-content max-w-full min-w-10 font-medium outline-none aria-invalid:text-failed"
      />
      <span role="alert" className="shrink-0 text-xs text-failed">
        {isTaken ? takenMessage : ""}
      </span>
    </>
  );
}
