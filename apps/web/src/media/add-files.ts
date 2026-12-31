import type { ClipKind } from "@b0wer/contracts";
import { showNotice } from "../app/notices.ts";
import { call, tryCall } from "../app/rpc.ts";

export const mediaDragType = "application/x-bower-media";
export const mediaKindDragType = (kind: ClipKind): string => `${mediaDragType}-${kind}`;

const copyIntoStore = async (file: File): Promise<ReadonlyArray<string>> => {
  const response = await fetch(`/api/upload?name=${encodeURIComponent(file.name)}`, {
    method: "POST",
    body: file,
  });
  const result: { mediaIds?: ReadonlyArray<string>; message?: string } = await response.json();
  if (!response.ok) {
    showNotice(`${file.name}: ${result.message ?? "could not be added"}`);
  }
  return result.mediaIds ?? [];
};

const describeFile = ({ name, size, lastModified }: File) => ({ name, size, lastModified });

export const addFiles = async (
  projectId: string,
  files: ReadonlyArray<File>
): Promise<ReadonlyArray<string>> => {
  if (files.length === 0) {
    return [];
  }
  const linked = await call((client) =>
    client.LinkDroppedFiles({ projectId, files: files.map(describeFile) })
  );
  if (!linked) {
    return [];
  }
  const missing = files.filter(({ name, size }) =>
    linked.notFound.some((file) => file.name === name && file.size === size)
  );
  const copied = (await Promise.all(missing.map(copyIntoStore))).flat();
  if (copied.length > 0) {
    await call((client) => client.AddMediaToProject({ projectId, mediaIds: copied }));
  }
  return [...linked.mediaIds, ...copied];
};

const chooseInBrowser = (): Promise<ReadonlyArray<File>> =>
  new Promise((resolve) => {
    const input = Object.assign(document.createElement("input"), {
      type: "file",
      multiple: true,
      accept: "video/*,audio/*,image/*",
    });
    input.addEventListener("change", () => resolve([...(input.files ?? [])]));
    input.addEventListener("cancel", () => resolve([]));
    input.click();
  });

export const pickFiles = async (projectId: string): Promise<ReadonlyArray<string>> => {
  const picked = await tryCall((client) => client.PickMedia({ projectId }));
  return picked.ok ? picked.value.mediaIds : addFiles(projectId, await chooseInBrowser());
};
