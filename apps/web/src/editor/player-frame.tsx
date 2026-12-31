import type { HyperframesPlayer } from "@hyperframes/player";
import { useEffect, useRef } from "react";
import type {} from "./player-element.ts";
import { joinClasses } from "../ui/classes.ts";
import { postTo, useSession } from "./session.ts";
import { usePreviewMessages } from "./use-preview-messages.ts";

const settleTime = 150;

export function PlayerFrame({
  source,
  width,
  height,
  scale,
  isActive,
  onReady,
  onPick,
}: {
  source: string;
  width: number;
  height: number;
  scale: number;
  isActive: boolean;
  onReady: () => void;
  onPick: () => void;
}) {
  const session = useSession();
  const player = useRef<HyperframesPlayer>(null);

  usePreviewMessages(player, (message, element) => {
    switch (message.type) {
      case "loaded":
        session.effects.set(() => message.effects);
        session.pictureProblem.set(() => null);
        postTo(element, { type: "view", scale });
        postTo(element, { type: "select", id: session.selected.get()[0] ?? null });
        element.seek(session.time.get());
        setTimeout(onReady, settleTime);
        return;
      case "pick":
        session.selected.set(() => (message.id ? [message.id] : []));
        onPick();
        return;
      case "change":
        void session.edit({ _tag: "UpdateClip", id: message.id, change: message.change });
        return;
      case "samples":
        session.samples.set(() => ({ clipId: message.id, pictures: message.pictures }));
        return;
      case "problem":
        session.pictureProblem.set(() => message.message);
        return;
    }
  });

  useEffect(() => {
    const element = player.current;
    if (!isActive || !element) {
      return;
    }
    element.iframeElement.style.pointerEvents = "auto";
    session.usePlayer(element);
    if (session.isPlaying.get()) {
      element.seek(session.time.get());
      element.play();
    }
    const end = () => session.isPlaying.set(() => false);
    element.addEventListener("ended", end);
    return () => {
      element.removeEventListener("ended", end);
      element.pause();
      session.usePlayer(null);
    };
  }, [isActive, session]);

  useEffect(() => {
    if (player.current) {
      postTo(player.current, { type: "view", scale });
    }
  }, [scale]);

  useEffect(() => {
    if (!isActive) {
      return;
    }
    const frame = { id: 0 };
    const follow = () => {
      const element = player.current;
      if (element && session.isPlaying.get()) {
        session.time.set(() => element.currentTime);
      }
      frame.id = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(frame.id);
  }, [isActive, session]);

  return (
    <hyperframes-player
      ref={player}
      src={source}
      width={width}
      height={height}
      disable-click-to-play
      disable-fullscreen
      assets-loading-ui="none"
      className={joinClasses("absolute inset-0", !isActive && "pointer-events-none opacity-0")}
    />
  );
}
