import {
  allOperations,
  bowerOperations,
  needsProject,
  type OperationName,
  outsideOperations,
  projectOperations,
} from "../operations/definitions.ts";
import { type InputField, inputSchemaOf } from "../operations/input-schema.ts";
import { commandName, flagName } from "./names.ts";

const firstSentence = (description: string): string =>
  /^.*?\.(?=\s|$)/.exec(description)?.[0] ?? description;

const listOf = (operations: Readonly<Record<string, { readonly description: string }>>): string =>
  Object.entries(operations)
    .map(
      ([name, { description }]) => `  ${commandName(name).padEnd(16)}${firstSentence(description)}`
    )
    .join("\n");

export const overview = `bower                 Start bower and open it in the browser
bower stop            Stop bower
bower init            Set up or update bower
bower skills          Show where the skills for agents are
bower help <command>  Show how to use a command

Projects and effects:
${listOf(bowerOperations)}

One project:
${listOf(projectOperations)}

Showing your work in bower:
${listOf(outsideOperations)}

Commands for one project use the project of the current folder. Use --project with an id, a name or group/name to choose another.
Commands start bower if it isn't running. They print JSON. If one fails, it prints {"error": "..."} to stderr and exits with 1.`;

const isSimple = ({ type, items }: InputField): boolean =>
  type === "array" ? isSimple(items ?? {}) : ["string", "number", "boolean"].includes(type ?? "");

const typeLabel = ({ type, enum: choices, items }: InputField): string => {
  if (choices) {
    return choices.join(" or ");
  }
  return type === "array" && items ? `list of ${typeLabel(items)}` : (type ?? "json");
};

const describeField = (name: string, field: InputField, isRequired: boolean): string => {
  const kind = isSimple(field) ? typeLabel(field) : "JSON, or - to read it from stdin";
  const details = [kind, isRequired ? "required" : "", field.description ?? ""];
  return `  --${flagName(name)}  ${details.filter((part) => part !== "").join(". ")}`;
};

export const helpFor = (name: OperationName): string => {
  const definition = allOperations[name];
  const { fields, required, definitions } = inputSchemaOf(definition);
  const entries = Object.entries(fields);
  const positional = definition.positional.map((field) => `<${flagName(field)}>`);
  const flags = [
    ...entries.map(([field, details]) => describeField(field, details, required.includes(field))),
    ...(needsProject(name) ? ["  --project  Another project's id, name or group/name"] : []),
  ];
  const optionsTitle =
    positional.length > 0
      ? "Options. The ones above can be given in that order without their names:"
      : "Options:";
  const complex = entries.filter(([, field]) => !isSimple(field));
  return [
    ["bower", commandName(name), ...positional].join(" "),
    definition.description,
    ...(flags.length > 0 ? [`${optionsTitle}\n${flags.join("\n")}`] : []),
    ...complex.map(
      ([field, schema]) =>
        `JSON schema of --${flagName(field)}:\n${JSON.stringify({ ...schema, ...(Object.keys(definitions).length > 0 ? { $defs: definitions } : {}) })}`
    ),
  ].join("\n\n");
};
