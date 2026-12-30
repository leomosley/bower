export const joinClasses = (...names: ReadonlyArray<string | false | null | undefined>): string =>
  names.filter(Boolean).join(" ");

export const dialogBackdropClasses = "fixed inset-0 bg-backdrop";

export const dialogClasses =
  "fixed inset-0 m-auto rounded-2xl border border-edge bg-dialog text-ink outline-none backdrop:bg-transparent";

export const menuClasses =
  "z-50 max-h-80 min-w-44 overflow-auto rounded-lg border border-line bg-floating p-1 text-ink shadow-lg outline-none";

export const menuItemClasses =
  "flex min-h-7 items-center gap-2 rounded-[4px] px-2 py-1 text-left outline-none data-highlighted:bg-selected data-checked:bg-selected data-disabled:text-dim";
