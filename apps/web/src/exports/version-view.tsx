import type { VideoExport } from "@b0wer/contracts";
import { FolderOpen, Trash2 } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { call } from "../app/rpc.ts";
import { lengthLabel } from "../sidebar/content-labels.ts";
import { Button } from "../ui/button.tsx";
import { ConfirmDialog } from "../ui/confirm-dialog.tsx";
import { IconButton } from "../ui/icon-button.tsx";
import { NameField } from "../ui/name-field.tsx";
import { settingsLabel, sizeLabel } from "./labels.ts";

function Player({ version: { id, name }, isShown }: { version: VideoExport; isShown: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (!isShown) {
      video.current?.pause();
    }
  }, [isShown]);
  return (
    <video
      ref={video}
      src={`/api/exports/${id}/file`}
      aria-label={name}
      controls
      className="absolute inset-0 m-auto max-h-full max-w-full rounded-lg bg-stage"
    />
  );
}

function VersionDetails({
  version,
  otherNames,
  children,
}: {
  version: VideoExport;
  otherNames: ReadonlyArray<string>;
  children: ReactNode;
}) {
  const { id: exportId, name, missing, width, height, duration, size } = version;
  const [isRemoving, setIsRemoving] = useState(false);
  return (
    <div className="flex items-center gap-2">
      <div className="grid min-w-0 flex-1">
        <span className="flex min-w-0 items-center gap-2">
          <NameField
            label="File name"
            name={name}
            otherNames={otherNames}
            takenMessage="Another export has that name"
            onRename={(next) =>
              void call((client) => client.RenameExport({ exportId, name: next }))
            }
          />
        </span>
        <span className="truncate text-xs text-quiet tabular-nums">
          {width} × {height} · {lengthLabel(duration)} · {settingsLabel(version)} ·{" "}
          {sizeLabel(size)}
        </span>
      </div>
      {children}
      <Button
        size="small"
        disabled={missing}
        onClick={() => call((client) => client.RevealExport({ exportId }))}
      >
        <FolderOpen size={14} strokeWidth={1.75} aria-hidden="true" />
        Show file
      </Button>
      <IconButton icon={Trash2} label="Delete" onClick={() => setIsRemoving(true)} />
      <ConfirmDialog
        open={isRemoving}
        title={`Delete version ${version.version}?`}
        description={`This deletes ${name}.mp4 from your computer. Your edit stays as it is.`}
        action="Delete"
        onConfirm={() => void call((client) => client.RemoveExport({ exportId }))}
        onClose={() => setIsRemoving(false)}
      />
    </div>
  );
}

export function VersionView({
  version,
  otherNames,
  isShown,
  children,
}: {
  version: VideoExport;
  otherNames: ReadonlyArray<string>;
  isShown: boolean;
  children: ReactNode;
}) {
  return (
    <>
      <div className="relative min-h-0 flex-1">
        {version.missing ? (
          <p className="absolute inset-0 grid place-content-center gap-1 text-center">
            <span className="text-failed">File missing</span>
            <span className="text-xs wrap-anywhere text-quiet">It was at {version.path}</span>
          </p>
        ) : (
          <Player version={version} isShown={isShown} />
        )}
      </div>
      <VersionDetails version={version} otherNames={otherNames}>
        {children}
      </VersionDetails>
    </>
  );
}
