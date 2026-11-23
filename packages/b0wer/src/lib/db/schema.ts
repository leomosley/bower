import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const song = pgTable(
  "song",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: text("title").notNull(),
    artist: text("artist"),
    album: text("album"),
    durationMs: integer("duration_ms"),
    sourceUrl: text("source_url"),
    sourceId: text("source_id").unique(),
    artworkUrl: text("artwork_url"),
    downloadStatus: text("download_status").default("queued").notNull(),
    downloadError: text("download_error"),
    filePath: text("file_path"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("song_artist_idx").on(table.artist),
    index("song_album_idx").on(table.album),
    index("song_duration_ms_idx").on(table.durationMs),
    index("song_created_at_idx").on(table.createdAt),
  ]
);

export const playlist = pgTable("playlist", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  link: text("link"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
});

export const playlistSlot = pgTable(
  "playlist_slot",
  {
    playlistId: uuid("playlist_id")
      .notNull()
      .references(() => playlist.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    songId: uuid("song_id")
      .notNull()
      .references(() => song.id, { onDelete: "restrict" }),
    startOffsetMs: integer("start_offset_ms").default(0).notNull(),
    endOffsetMs: integer("end_offset_ms"),
  },
  (table) => [
    primaryKey({ columns: [table.playlistId, table.position] }),
    check("position_positive", sql`${table.position} > 0`),
    check("start_offset_nonnegative", sql`${table.startOffsetMs} >= 0`),
    check(
      "end_after_start",
      sql`${table.endOffsetMs} IS NULL OR ${table.endOffsetMs} > ${table.startOffsetMs}`
    ),
  ]
);

export const playlistSong = pgTable(
  "playlist_song",
  {
    playlistId: uuid("playlist_id")
      .notNull()
      .references(() => playlist.id, { onDelete: "cascade" }),
    songId: uuid("song_id")
      .notNull()
      .references(() => song.id, { onDelete: "restrict" }),
    addedAt: timestamp("added_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [primaryKey({ columns: [table.playlistId, table.songId] })]
);

export const visual = pgTable("visual", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  filePath: text("file_path").notNull(),
  mimeType: text("mime_type").notNull(),
  width: integer("width"),
  height: integer("height"),
  durationMs: integer("duration_ms"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const playlistVisual = pgTable(
  "playlist_visual",
  {
    playlistId: uuid("playlist_id")
      .notNull()
      .references(() => playlist.id, { onDelete: "cascade" }),
    visualId: uuid("visual_id")
      .notNull()
      .references(() => visual.id, { onDelete: "restrict" }),
  },
  (table) => [primaryKey({ columns: [table.playlistId, table.visualId] })]
);

export const setting = pgTable(
  "setting",
  {
    id: integer("id").default(1).primaryKey(),
    mediaLocation: text("media_location").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [check("setting_singleton", sql`${table.id} = 1`)]
);
