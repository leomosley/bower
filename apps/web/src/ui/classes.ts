export const joinClasses = (...names: ReadonlyArray<string | false | null | undefined>): string =>
  names.filter(Boolean).join(" ");

export const dialogBackdropClasses = "fixed inset-0 bg-backdrop";

export const dialogClasses =
  "fixed inset-0 m-auto rounded-2xl border border-edge bg-dialog text-ink outline-none backdrop:bg-transparent";

const menuSurfaceClasses =
  "z-50 max-h-80 overflow-auto rounded-lg border border-line bg-floating p-1 text-ink shadow-lg outline-none";

const menuRowClasses =
  "flex items-center gap-2 rounded-sm px-2 text-left outline-none data-highlighted:bg-selected data-checked:bg-selected data-disabled:text-dim";

export const menuClasses = joinClasses(menuSurfaceClasses, "min-w-44");

export const menuItemClasses = joinClasses(menuRowClasses, "min-h-7 py-1");

export const compactMenuClasses = joinClasses(menuSurfaceClasses, "min-w-28 text-xs");

export const compactMenuItemClasses = joinClasses(menuRowClasses, "h-6");
