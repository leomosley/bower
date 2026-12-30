import { Search } from "lucide-react";

export function SearchField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-md px-sidebar text-quiet transition-colors focus-within:bg-hover hover:bg-hover">
      <Search size={16} strokeWidth={1.75} aria-hidden="true" />
      <input
        type="search"
        placeholder="Search"
        aria-label={label}
        value={value}
        onChange={({ target }) => onChange(target.value)}
        className="w-full min-w-0 font-medium text-ink outline-none"
      />
    </label>
  );
}
