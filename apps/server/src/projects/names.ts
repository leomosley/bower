const firstName = "New Project";

export const sameName = (left: string, right: string): boolean =>
  left.trim().toLowerCase() === right.trim().toLowerCase();

export const nextProjectName = (names: ReadonlyArray<string>, number = 0): string => {
  const candidate = number === 0 ? firstName : `${firstName} ${number}`;
  return names.some((name) => sameName(name, candidate))
    ? nextProjectName(names, number + 1)
    : candidate;
};

export const fileNameOf = (name: string): string =>
  name
    .replaceAll(/[/\\:*?"<>|\u0000-\u001F]/g, "-")
    .replace(/^\.+/, "")
    .trim();
