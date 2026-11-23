CREATE TABLE "playlist_song" (
	"playlist_id" uuid NOT NULL,
	"song_id" uuid NOT NULL,
	"added_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "playlist_song_playlist_id_song_id_pk" PRIMARY KEY("playlist_id","song_id")
);
--> statement-breakpoint
ALTER TABLE "song" ADD COLUMN "source_id" text;--> statement-breakpoint
ALTER TABLE "song" ADD COLUMN "artwork_url" text;--> statement-breakpoint
ALTER TABLE "song" ADD COLUMN "download_status" text DEFAULT 'queued' NOT NULL;--> statement-breakpoint
ALTER TABLE "song" ADD COLUMN "download_error" text;--> statement-breakpoint
ALTER TABLE "playlist_song" ADD CONSTRAINT "playlist_song_playlist_id_playlist_id_fk" FOREIGN KEY ("playlist_id") REFERENCES "public"."playlist"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "playlist_song" ADD CONSTRAINT "playlist_song_song_id_song_id_fk" FOREIGN KEY ("song_id") REFERENCES "public"."song"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "song" ADD CONSTRAINT "song_source_id_unique" UNIQUE("source_id");
--> statement-breakpoint
INSERT INTO "playlist_song" ("playlist_id", "song_id") SELECT DISTINCT "playlist_id", "song_id" FROM "playlist_slot";
--> statement-breakpoint
UPDATE "song" SET "download_status" = 'ready' WHERE "file_path" IS NOT NULL;
