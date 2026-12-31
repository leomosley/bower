import type {
  ChatContent,
  ExportSettings,
  Layout,
  MediaKind,
  Notice,
  PresetContent,
  Theme,
} from "@b0wer/contracts";
import { index, integer, primaryKey, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const projects = sqliteTable("projects", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  path: text("path").notNull(),
  finished: integer("finished", { mode: "boolean" }).notNull().default(false),
  changedAt: integer("changed_at").notNull(),
  movedAt: integer("moved_at").notNull(),
  notice: text("notice").$type<Notice>(),
  layout: text("layout", { mode: "json" }).$type<Layout>().notNull(),
  model: text("model"),
  sessionId: text("session_id"),
});

export const media = sqliteTable("media", {
  id: text("id").primaryKey(),
  path: text("path").notNull().unique(),
  name: text("name").notNull(),
  kind: text("kind").$type<MediaKind>().notNull(),
  duration: real("duration"),
  width: integer("width"),
  height: integer("height"),
  hasAudio: integer("has_audio", { mode: "boolean" }).notNull(),
  codec: text("codec"),
  forgotten: integer("forgotten", { mode: "boolean" }).notNull().default(false),
  addedAt: integer("added_at").notNull(),
});

export const projectMedia = sqliteTable(
  "project_media",
  {
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    mediaId: text("media_id")
      .notNull()
      .references(() => media.id, { onDelete: "cascade" }),
    src: text("src").notNull(),
    addedAt: integer("added_at").notNull(),
  },
  (table) => [primaryKey({ columns: [table.projectId, table.mediaId] })]
);

export const videoExports = sqliteTable(
  "video_exports",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    version: integer("version").notNull(),
    file: text("file").notNull(),
    edit: text("edit").notNull(),
    settings: text("settings", { mode: "json" }).$type<ExportSettings>().notNull(),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    duration: real("duration").notNull(),
    size: integer("size").notNull(),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [index("video_exports_project").on(table.projectId)]
);

export const chatItems = sqliteTable(
  "chat_items",
  {
    position: integer("position").primaryKey({ autoIncrement: true }),
    id: text("id").notNull().unique(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    createdAt: integer("created_at").notNull(),
    content: text("content", { mode: "json" }).$type<ChatContent>().notNull(),
  },
  (table) => [index("chat_items_project").on(table.projectId)]
);

export const settings = sqliteTable("settings", {
  id: integer("id").primaryKey(),
  onboarded: integer("onboarded", { mode: "boolean" }).notNull().default(false),
  theme: text("theme").$type<Theme>().notNull().default("system"),
  agentEnabled: integer("agent_enabled", { mode: "boolean" }).notNull().default(true),
});

export const presets = sqliteTable("presets", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  content: text("content", { mode: "json" }).$type<PresetContent>().notNull(),
});
