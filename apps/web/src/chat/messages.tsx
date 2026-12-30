import type { ProjectSummary } from "@b0wer/contracts";
import { Eraser, type LucideIcon, Minimize2 } from "lucide-react";
import { useEffect, useMemo, useRef } from "react";
import { useProjectState } from "../app/project-state.ts";
import { useShell } from "../app/shell.ts";
import { MediaPicture } from "../media/media-tile.tsx";
import { blocksOf, type ChatBlock, type ContentOf } from "./blocks.ts";
import { Turn } from "./turn.tsx";

const markers: Readonly<Record<ContentOf<"Marker">["marker"], { name: string; icon: LucideIcon }>> =
  {
    newSession: { name: "New session", icon: Eraser },
    compacted: { name: "Context compacted", icon: Minimize2 },
  };

function UserMessage({ content: { text, mediaIds } }: { content: ContentOf<"User"> }) {
  const media = useShell((shell) => shell.media);
  const attached = media.filter(({ id }) => mediaIds.includes(id));
  return (
    <div className="grid max-w-[80%] gap-2 justify-self-end rounded-2xl border border-line bg-floating p-3">
      {attached.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {attached.map((item) => (
            <span key={item.id} title={item.name} className="w-16 text-xs">
              <MediaPicture item={item} className="h-16 rounded-md" />
            </span>
          ))}
        </div>
      ) : null}
      {text ? <p className="wrap-anywhere whitespace-pre-wrap">{text}</p> : null}
    </div>
  );
}

function MarkerLine({ content: { marker } }: { content: ContentOf<"Marker"> }) {
  const { name, icon: Icon } = markers[marker];
  return (
    <p className="flex items-center gap-2 text-xs text-quiet before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">
      <Icon size={14} aria-hidden="true" />
      {name}
    </p>
  );
}

function Block({ block, projectId }: { block: ChatBlock; projectId: string }) {
  switch (block.type) {
    case "user":
      return <UserMessage content={block.content} />;
    case "marker":
      return <MarkerLine content={block.content} />;
    case "turn":
      return <Turn block={block} projectId={projectId} />;
  }
}

const useStickToEnd = (sentCount: number) => {
  const scroller = useRef<HTMLDivElement>(null);
  const isAtEnd = useRef(true);
  const lastTop = useRef(0);
  useEffect(() => {
    isAtEnd.current = true;
  }, [sentCount]);
  useEffect(() => {
    const element = scroller.current;
    const content = element?.firstElementChild;
    if (!element || !content) {
      return;
    }
    const observer = new ResizeObserver(() => {
      if (isAtEnd.current) {
        element.scrollTop = element.scrollHeight;
      }
    });
    observer.observe(content);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const onScroll = () => {
    const element = scroller.current;
    if (!element || element.clientHeight === 0) {
      return;
    }
    const { scrollTop, scrollHeight, clientHeight } = element;
    const isNearEnd = scrollHeight - scrollTop - clientHeight < 40;
    const movedUp = scrollTop < lastTop.current;
    isAtEnd.current = isNearEnd || (isAtEnd.current && !movedUp);
    lastTop.current = scrollTop;
  };
  return { scroller, onScroll };
};

export function Messages({ project: { id: projectId } }: { project: ProjectSummary }) {
  const chat = useProjectState((state) => state.chat);
  const blocks = useMemo(() => blocksOf(chat ?? []), [chat]);
  const { scroller, onScroll } = useStickToEnd(blocks.filter(({ type }) => type === "user").length);
  return (
    <div ref={scroller} onScroll={onScroll} className="min-h-0 flex-1 overflow-auto">
      <div className="mx-auto grid w-full max-w-184 gap-4 px-5 py-5 *:min-w-0">
        {blocks.map((block) => (
          <Block key={block.id} block={block} projectId={projectId} />
        ))}
      </div>
    </div>
  );
}
