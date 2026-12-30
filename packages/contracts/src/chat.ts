import { Schema } from "effect";

export const Question = Schema.Struct({
  question: Schema.String,
  options: Schema.Array(Schema.Struct({ label: Schema.String, description: Schema.String })),
  multiSelect: Schema.Boolean,
});
export type Question = typeof Question.Type;

export const ActivityStatus = Schema.Literals(["running", "done", "failed"]);
export type ActivityStatus = typeof ActivityStatus.Type;

export const ChatContent = Schema.Union([
  Schema.TaggedStruct("User", {
    text: Schema.String,
    mediaIds: Schema.Array(Schema.String),
  }),
  Schema.TaggedStruct("Turn", {
    endedAt: Schema.NullOr(Schema.Finite),
    stopped: Schema.Boolean,
    error: Schema.NullOr(Schema.String),
  }),
  Schema.TaggedStruct("Assistant", { text: Schema.String }),
  Schema.TaggedStruct("Activity", {
    title: Schema.String,
    detail: Schema.String,
    status: ActivityStatus,
  }),
  Schema.TaggedStruct("Approval", {
    title: Schema.String,
    detail: Schema.String,
    decision: Schema.NullOr(Schema.Literals(["allowed", "always", "denied"])),
  }),
  Schema.TaggedStruct("Questions", {
    questions: Schema.Array(Question),
    answers: Schema.NullOr(Schema.Record(Schema.String, Schema.String)),
  }),
  Schema.TaggedStruct("Marker", { marker: Schema.Literals(["newSession", "compacted"]) }),
]);
export type ChatContent = typeof ChatContent.Type;

export const ChatItem = Schema.Struct({
  id: Schema.String,
  createdAt: Schema.Finite,
  content: ChatContent,
});
export type ChatItem = typeof ChatItem.Type;

export const Answer = Schema.Union([
  Schema.TaggedStruct("Decision", { decision: Schema.Literals(["allowed", "always", "denied"]) }),
  Schema.TaggedStruct("Answers", { answers: Schema.Record(Schema.String, Schema.String) }),
]);
export type Answer = typeof Answer.Type;
