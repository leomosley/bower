import { Schema } from "effect";
import type { Definition } from "./definitions.ts";

export interface InputField {
  readonly type?: string;
  readonly description?: string;
  readonly enum?: ReadonlyArray<string | number>;
  readonly items?: InputField;
}

export interface InputSchema {
  readonly fields: Readonly<Record<string, InputField>>;
  readonly required: ReadonlyArray<string>;
  readonly definitions: Readonly<Record<string, unknown>>;
}

export const inputSchemaOf = ({ input }: Pick<Definition, "input">): InputSchema => {
  const { schema, definitions } = Schema.toJsonSchemaDocument(input);
  return {
    fields: (schema["properties"] ?? {}) as InputSchema["fields"],
    required: (schema["required"] ?? []) as InputSchema["required"],
    definitions,
  };
};
