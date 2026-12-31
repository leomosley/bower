import type { Clip, Edit } from "@b0wer/contracts";
import { type DragEvent, useState } from "react";
import { addFiles, mediaDragType, mediaKindDragType } from "../media/add-files.ts";
import type { EditorSession } from "./session.ts";

const isMediaDrag = ({ dataTransfer }: DragEvent): boolean =>
  dataTransfer.types.includes(mediaDragType) || dataTransfer.types.includes("Files");

const clipUnder = ({ target }: DragEvent): string | undefined =>
  target instanceof Element
    ? target.closest<HTMLElement>("[data-clip]")?.dataset["clip"]
    : undefined;

const replaceableClip = (event: DragEvent, clips: ReadonlyArray<Clip>): string | null => {
  const id = clipUnder(event);
  const clip = clips.find((candidate) => candidate.id === id);
  return clip && event.dataTransfer.types.includes(mediaKindDragType(clip.kind)) ? clip.id : null;
};

export const useMediaDrop = (
  session: EditorSession,
  clips: ReadonlyArray<Clip>,
  placeAt: (x: number, y: number) => { readonly start: number; readonly track?: number }
) => {
  const [replacing, setReplacing] = useState<string | null>(null);

  const editsFor = async (event: DragEvent): Promise<ReadonlyArray<Edit>> => {
    const { dataTransfer, clientX, clientY } = event;
    const id = replaceableClip(event, clips);
    const place = placeAt(clientX, clientY);
    const dragged = dataTransfer.getData(mediaDragType);
    if (id) {
      return [{ _tag: "ReplaceMedia", id, mediaId: dragged }];
    }
    const mediaIds = dragged
      ? [dragged]
      : await addFiles(session.projectId, [...dataTransfer.files]);
    return mediaIds.map((mediaId) => ({ _tag: "AddMedia", mediaId, ...place }));
  };

  return {
    replacing,
    handlers: {
      onDragOver: (event: DragEvent) => {
        if (isMediaDrag(event)) {
          event.preventDefault();
          setReplacing(replaceableClip(event, clips));
        }
      },
      onDragLeave: (event: DragEvent) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setReplacing(null);
        }
      },
      onDrop: async (event: DragEvent) => {
        if (isMediaDrag(event)) {
          event.preventDefault();
          setReplacing(null);
          await session.edit(...(await editsFor(event)));
        }
      },
    },
  };
};
