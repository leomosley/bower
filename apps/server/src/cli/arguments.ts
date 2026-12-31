import { BowerError } from "@b0wer/contracts";
import { Effect } from "effect";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { allOperations, needsProject, type OperationName } from "../operations/definitions.ts";
import { type InputField, type InputSchema, inputSchemaOf } from "../operations/input-schema.ts";
import { flagName } from "./names.ts";

export interface Request {
  readonly project: string;
  readonly input: Readonly<Record<string, unknown>>;
}

interface Surroundings {
  readonly folder: string;
  readonly readInput: () => string;
}

type Given = string | boolean;

const readJson = (field: string, text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    throw new BowerError({ message: `${field} needs to be valid JSON` });
  }
};

const valueOf = (
  name: string,
  field: InputField | undefined,
  given: Given,
  { readInput }: Surroundings
): unknown => {
  if (typeof given === "boolean") {
    return given;
  }
  const text = given === "-" ? readInput() : given;
  return field?.type === "string" ? text : readJson(name, text);
};

const isList = (field: InputField | undefined): boolean =>
  field?.type === "array" && ["string", "number"].includes(field.items?.type ?? "");

const readPositionals = (
  { fields }: InputSchema,
  names: ReadonlyArray<string>,
  given: ReadonlyArray<string>,
  surroundings: Surroundings
): ReadonlyArray<readonly [string, unknown]> => {
  const last = names.at(-1);
  const list = last !== undefined && isList(fields[last]) ? last : undefined;
  const single = list ? names.slice(0, -1) : names;
  if (!list && given.length > single.length) {
    throw new BowerError({ message: `${given[single.length]} was not expected` });
  }
  const values = single.flatMap((name, index) => {
    const text = given[index];
    return text === undefined
      ? []
      : [[name, valueOf(name, fields[name], text, surroundings)] as const];
  });
  const rest = given.slice(single.length);
  return list && rest.length > 0
    ? [
        ...values,
        [list, rest.map((text) => valueOf(list, fields[list]?.items, text, surroundings))],
      ]
    : values;
};

const absolute = (value: unknown, folder: string): unknown => {
  if (Array.isArray(value)) {
    return value.map((path) => absolute(path, folder));
  }
  return typeof value === "string" ? resolve(folder, value) : value;
};

const parse = (
  name: OperationName,
  given: ReadonlyArray<string>,
  surroundings: Surroundings
): Request => {
  const definition = allOperations[name];
  const files: ReadonlyArray<string> = definition.files;
  const schema = inputSchemaOf(definition);
  const fields = Object.entries(schema.fields);
  const takesProject = needsProject(name);
  const { values, positionals } = parseArgs({
    args: [...given],
    allowPositionals: true,
    options: {
      ...Object.fromEntries(
        fields.map(([field, { type }]) => [
          flagName(field),
          { type: type === "boolean" ? ("boolean" as const) : ("string" as const) },
        ])
      ),
      ...(takesProject ? { project: { type: "string" as const } } : {}),
    },
  });
  const flags: Readonly<Record<string, Given | undefined>> = values;
  const input = Object.fromEntries([
    ...readPositionals(schema, definition.positional, positionals, surroundings),
    ...fields.flatMap(([field, details]) => {
      const value = flags[flagName(field)];
      return value === undefined ? [] : [[field, valueOf(field, details, value, surroundings)]];
    }),
  ]) as Request["input"];
  const missing = schema.required.find((field) => input[field] === undefined);
  if (missing) {
    throw new BowerError({ message: `${missing} is missing` });
  }
  const project = flags["project"];
  return {
    project: takesProject && typeof project === "string" ? project : surroundings.folder,
    input: Object.fromEntries(
      Object.entries(input).map(([field, value]) => [
        field,
        files.includes(field) ? absolute(value, surroundings.folder) : value,
      ])
    ),
  };
};

export const parseRequest = (
  name: OperationName,
  given: ReadonlyArray<string>,
  surroundings: Surroundings
): Effect.Effect<Request, BowerError> =>
  Effect.try({
    try: () => parse(name, given, surroundings),
    catch: (error) =>
      error instanceof BowerError
        ? error
        : new BowerError({ message: error instanceof Error ? error.message : "Try bower help" }),
  });
