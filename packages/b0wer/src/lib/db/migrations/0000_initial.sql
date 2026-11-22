CREATE TABLE "playlist" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"link" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "playlist_slot" (
	"playlist_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"song_id" uuid NOT NULL,
	"start_offset_ms" integer DEFAULT 0 NOT NULL,
	"end_offset_ms" integer,
	CONSTRAINT "playlist_slot_playlist_id_position_pk" PRIMARY KEY("playlist_id","position"),
	CONSTRAINT "position_positive" CHECK ("playlist_slot"."position" > 0),
	CONSTRAINT "start_offset_nonnegative" CHECK ("playlist_slot"."start_offset_ms" >= 0),
	CONSTRAINT "end_after_start" CHECK ("playlist_slot"."end_offset_ms" IS NULL OR "playlist_slot"."end_offset_ms" > "playlist_slot"."start_offset_ms")
);
--> statement-breakpoint
CREATE TABLE "playlist_visual" (
	"playlist_id" uuid NOT NULL,
	"visual_id" uuid NOT NULL,
	CONSTRAINT "playlist_visual_playlist_id_visual_id_pk" PRIMARY KEY("playlist_id","visual_id")
);
--> statement-breakpoint
CREATE TABLE "setting" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"media_location" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "setting_singleton" CHECK ("setting"."id" = 1)
);
--> statement-breakpoint
CREATE TABLE "song" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"artist" text,
	"album" text,
	"duration_ms" integer,
	"source_url" text,
	"file_path" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "visual" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"file_path" text NOT NULL,
	"mime_type" text NOT NULL,
	"width" integer,
	"height" integer,
	"duration_ms" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "playlist_slot" ADD CONSTRAINT "playlist_slot_playlist_id_playlist_id_fk" FOREIGN KEY ("playlist_id") REFERENCES "public"."playlist"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "playlist_slot" ADD CONSTRAINT "playlist_slot_song_id_song_id_fk" FOREIGN KEY ("song_id") REFERENCES "public"."song"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "playlist_visual" ADD CONSTRAINT "playlist_visual_playlist_id_playlist_id_fk" FOREIGN KEY ("playlist_id") REFERENCES "public"."playlist"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "playlist_visual" ADD CONSTRAINT "playlist_visual_visual_id_visual_id_fk" FOREIGN KEY ("visual_id") REFERENCES "public"."visual"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "song_artist_idx" ON "song" USING btree ("artist");--> statement-breakpoint
CREATE INDEX "song_album_idx" ON "song" USING btree ("album");--> statement-breakpoint
CREATE INDEX "song_duration_ms_idx" ON "song" USING btree ("duration_ms");--> statement-breakpoint
CREATE INDEX "song_created_at_idx" ON "song" USING btree ("created_at");