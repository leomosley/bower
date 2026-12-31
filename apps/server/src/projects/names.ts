export const firstProjectName = "New Project";

export const sameName = (left: string, right: string): boolean =>
  left.trim().toLowerCase() === right.trim().toLowerCase();

export const nextProjectName = (
  names: ReadonlyArray<string>,
  wanted = firstProjectName,
  number = 0
): string => {
  const candidate = number === 0 ? wanted : `${wanted} ${number}`;
  return names.some((name) => sameName(name, candidate))
    ? nextProjectName(names, wanted, number + 1)
    : candidate;
};

export const fileNameOf = (name: string): string =>
  name
    .replaceAll(/[/\\:*?"<>|\u0000-\u001F]/g, "-")
    .replace(/^\.+/, "")
    .trim();
