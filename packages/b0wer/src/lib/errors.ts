import { Schema } from "effect";

export class RuntimeError extends Schema.TaggedError<RuntimeError>()("RuntimeError", {
  message: Schema.String,
  cause: Schema.optional(Schema.Defect()),
}) {}

export class PodmanError extends Schema.TaggedError<PodmanError>()("PodmanError", {
  message: Schema.String,
  cause: Schema.optional(Schema.Defect()),
}) {}

export class PortInUseError extends Schema.TaggedError<PortInUseError>()("PortInUseError", {
  message: Schema.String,
}) {}

export class ReadinessError extends Schema.TaggedError<ReadinessError>()("ReadinessError", {
  service: Schema.Literals(["server", "database"]),
  message: Schema.String,
}) {}

export type StartupError = RuntimeError | PodmanError | PortInUseError | ReadinessError;
