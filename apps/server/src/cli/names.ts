export const commandName = (operation: string): string => operation.replaceAll("_", "-");

export const operationName = (command: string): string => command.replaceAll("-", "_");

export const flagName = (field: string): string =>
  field.replaceAll(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
