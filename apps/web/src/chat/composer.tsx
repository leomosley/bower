import type { ProjectSummary } from "@b0wer/contracts";
import { Paperclip } from "lucide-react";
import { type FormEvent, type KeyboardEvent, useState } from "react";
import { showNotice } from "../app/notices.ts";
import { call, tryCall } from "../app/rpc.ts";
import { useShell } from "../app/shell.ts";
import { addFiles, pickFiles } from "../media/add-files.ts";
import { MediaPicture, RemoveButton } from "../media/media-tile.tsx";
import { useFileDrop } from "../media/use-file-drop.ts";
import { joinClasses } from "../ui/classes.ts";
import { IconButton } from "../ui/icon-button.tsx";
import { SendButton, VoiceButton } from "./composer-buttons.tsx";
import { ModelMenu, PermissionMenu } from "./composer-menus.tsx";
import { CommandMenu } from "./command-menu.tsx";
import { type Command, commandsFor } from "./commands.ts";
import { emptyDraft, useDraft } from "./drafts.ts";
import { useVoice } from "./use-voice.ts";

function Attachments({
  mediaIds,
  onRemove,
}: {
  mediaIds: ReadonlyArray<string>;
  onRemove: (mediaId: string) => void;
}) {
  const media = useShell((shell) => shell.media);
  const attached = media.filter(({ id }) => mediaIds.includes(id));
  if (attached.length === 0) {
    return null;
  }
  return (
    <div className="flex flex-wrap gap-2 px-4 pt-4">
      {attached.map((item) => (
        <div key={item.id} title={item.name} className="group relative w-16 text-xs">
          <MediaPicture item={item} className="h-16 rounded-md" />
          <RemoveButton
            label={`Remove ${item.name} from this message`}
            onClick={() => onRemove(item.id)}
            className="absolute -top-1.5 -right-1.5"
          />
        </div>
      ))}
    </div>
  );
}

export function Composer({ project, isWaiting }: { project: ProjectSummary; isWaiting: boolean }) {
  const { id: projectId, work } = project;
  const [draft, changeDraft] = useDraft(projectId);
  const [highlighted, setHighlighted] = useState(0);
  const isWorking = isWaiting || (work !== null && work.kind !== "rendering");
  const commands = commandsFor(draft.text);
  const canSend = draft.text.trim() !== "" || draft.mediaIds.length > 0;

  const attach = (mediaIds: ReadonlyArray<string>) =>
    changeDraft((current) => ({
      ...current,
      mediaIds: [...new Set([...current.mediaIds, ...mediaIds])],
    }));
  const { isOver, handlers } = useFileDrop(async (files) =>
    attach(await addFiles(projectId, files))
  );
  const voice = useVoice((words) =>
    changeDraft((current) => ({
      ...current,
      text: [current.text, words].filter((part) => part !== "").join(" "),
    }))
  );

  const runCommand = (command: Command) => {
    if (!isWorking) {
      changeDraft((current) => ({ ...current, text: "" }));
      void command.run(projectId);
    }
  };
  const submit = async (event?: FormEvent) => {
    event?.preventDefault();
    const command = commands[Math.min(highlighted, commands.length - 1)];
    if (command) {
      runCommand(command);
      return;
    }
    if (!canSend) {
      return;
    }
    const sent = draft;
    changeDraft(() => emptyDraft);
    const result = await tryCall((client) =>
      client.SendMessage({ projectId, text: sent.text.trim(), mediaIds: sent.mediaIds })
    );
    if (!result.ok) {
      showNotice(result.message);
      changeDraft((current) => (current === emptyDraft ? sent : current));
    }
  };
  const handleKey = (event: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step && commands.length > 0) {
      event.preventDefault();
      setHighlighted((highlighted + step + commands.length) % commands.length);
    }
    if (event.key === "Escape" && voice.voice.step === "recording") {
      event.preventDefault();
      voice.discard();
    }
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void submit();
    }
  };

  return (
    <form
      {...handlers}
      onSubmit={submit}
      onKeyDown={(event) =>
        event.target instanceof HTMLButtonElement ? undefined : handleKey(event)
      }
      className={joinClasses(
        "@container relative mx-auto w-[calc(100%-2.5rem)] max-w-174 rounded-2xl border border-line bg-raised transition-colors focus-within:border-edge",
        isOver && "border-dashed border-accent"
      )}
    >
      {commands.length > 0 ? (
        <CommandMenu
          commands={commands}
          highlighted={Math.min(highlighted, commands.length - 1)}
          isWorking={isWorking}
          onRun={runCommand}
        />
      ) : null}
      <Attachments
        mediaIds={draft.mediaIds}
        onRemove={(removed) =>
          changeDraft((current) => ({
            ...current,
            mediaIds: current.mediaIds.filter((id) => id !== removed),
          }))
        }
      />
      <textarea
        aria-label="Message the agent"
        placeholder="Ask anything. / for commands"
        value={draft.text}
        onChange={({ target }) => {
          setHighlighted(0);
          changeDraft((current) => ({ ...current, text: target.value }));
        }}
        className="block field-sizing-content max-h-60 min-h-[69px] w-full resize-none px-4 pt-4 pb-1 outline-none"
      />
      <footer className="flex items-center gap-1 px-2 pb-2">
        <IconButton
          icon={Paperclip}
          label="Attach files"
          onClick={async () => attach(await pickFiles(projectId))}
        />
        <span className="flex-1" />
        <ModelMenu project={project} />
        <PermissionMenu project={project} />
        <VoiceButton voice={voice} />
        <SendButton
          canSend={canSend}
          canStop={isWorking}
          onStop={() => call((client) => client.StopAgent({ projectId }))}
        />
      </footer>
    </form>
  );
}
