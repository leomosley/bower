import type { MediaItem, ProjectSummary } from "@b0wer/contracts";
import { call } from "../app/rpc.ts";
import { type MediaActions, MediaGallery } from "./media-gallery.tsx";

export function MediaStore({
  project: { id: projectId, media },
  items,
  onPreview,
}: {
  project: ProjectSummary;
  items: ReadonlyArray<MediaItem>;
  onPreview: (mediaId: string) => void;
}) {
  const inProject = new Set(media.map(({ id }) => id));
  const actionsFor = ({ id, name }: MediaItem): MediaActions =>
    inProject.has(id)
      ? { remove: null, add: "added" }
      : {
          remove: {
            label: `Remove ${name} from bower`,
            run: () => void call((client) => client.ForgetMedia({ mediaId: id })),
          },
          add: {
            label: `Add ${name} to this project`,
            run: () =>
              void call((client) => client.AddMediaToProject({ projectId, mediaIds: [id] })),
          },
        };
  return <MediaGallery items={items} actionsFor={actionsFor} onPreview={onPreview} />;
}
