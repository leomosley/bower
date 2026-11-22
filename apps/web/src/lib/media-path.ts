export function withHomePrefix(suffix: string) {
  return `~/${suffix.startsWith("~/") ? suffix.slice(2) : suffix.replace(/^\/+/, "")}`;
}

export function mediaPathSuffix(path: string) {
  return path.startsWith("~/") ? path.slice(2) : "";
}
