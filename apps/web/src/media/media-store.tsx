import type { MediaItem, ProjectSummary } from "@b0wer/contracts";
import { call } from "../app/rpc.ts";
import { useShell } from "../app/shell.ts";
import { Button } from "../ui/button.tsx";
import { MediaPicture, RemoveButton, tileClasses, tileGridClasses } from "./media-tile.tsx";

function StoreTile({
  item,
  projectId,
  isInProject,
  onPreview,
}: {
  item: MediaItem;
  projectId: string;
  isInProject: boolean;
  onPreview: (mediaId: string) => void;
}) {
  const { id, name } = item;
  const add = () => call((client) => client.AddMediaToProject({ projectId, mediaIds: [id] }));
  return (
    <div className="group relative grid content-start gap-1">
      <button type="button" onClick={() => onPreview(id)} className={tileClasses}>
        <MediaPicture item={item} />
        <span className="truncate">{name}</span>
      </button>
      {isInProject ? (
        <span className="text-center text-xs leading-6 text-quiet">In this project</span>
      ) : (
        <>
          <Button size="control" aria-label={`Add ${name} to this project`} onClick={add}>
            Add
          </Button>
          <RemoveButton
            label={`Remove ${name} from bower`}
            onClick={() => call((client) => client.ForgetMedia({ mediaId: id }))}
          />
        </>
      )}
    </div>
  );
}

export function MediaStore({
  project: { id: projectId, media },
  onPreview,
}: {
  project: ProjectSummary;
  onPreview: (mediaId: string) => void;
}) {
  const store = useShell((shell) => shell.media);
  const inProject = new Set(media.map(({ id }) => id));
  if (store.length === 0) {
    return <p className="text-quiet">Nothing here yet</p>;
  }
  return (
    <div className={tileGridClasses}>
      {store.map((item) => (
        <StoreTile
          key={item.id}
          item={item}
          projectId={projectId}
          isInProject={inProject.has(item.id)}
          onPreview={onPreview}
        />
      ))}
    </div>
  );
}
