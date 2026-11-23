import { Music2Icon } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "~/components/ui/avatar";

export function SongArtwork({
  sourceId,
  artworkUrl,
}: {
  sourceId?: string | null;
  artworkUrl?: string | null;
}) {
  const src =
    artworkUrl ??
    (sourceId && /^[\w-]{11}$/.test(sourceId)
      ? `https://i.ytimg.com/vi/${sourceId}/mqdefault.jpg`
      : undefined);
  return (
    <Avatar className="size-10 rounded-md after:rounded-md" aria-hidden="true">
      {src && (
        <AvatarImage
          className="rounded-md"
          src={src}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
        />
      )}
      <AvatarFallback className="rounded-md">
        <Music2Icon className="size-4" />
      </AvatarFallback>
    </Avatar>
  );
}
