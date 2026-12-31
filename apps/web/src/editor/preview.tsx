import type { Composition } from "@b0wer/contracts";
import { useEffect, useRef, useState } from "react";
import { useProjectState } from "../app/project-state.ts";
import { useShell } from "../app/shell.ts";
import { useStore } from "../app/store.ts";
import { PlayerFrame } from "./player-frame.tsx";
import { useSession } from "./session.ts";

const fitInside = (
  { width, height }: Pick<Composition, "width" | "height">,
  space: { readonly width: number; readonly height: number }
): number => Math.min(space.width / width, space.height / height);

const useSpace = () => {
  const area = useRef<HTMLDivElement>(null);
  const [space, setSpace] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const element = area.current;
    if (!element) {
      return;
    }
    const observer = new ResizeObserver(() =>
      setSpace({ width: element.clientWidth, height: element.clientHeight })
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return { area, space };
};

const useLoadedPlayer = (): boolean => {
  const [isLoaded, setLoaded] = useState(false);
  useEffect(() => {
    void import("@hyperframes/player").then(() => setLoaded(true));
  }, []);
  return isLoaded;
};

const useSyncedClips = (composition: Composition): void => {
  const session = useSession();
  const selectedId = useStore(session.selected, (ids) => (ids.length === 1 ? ids[0] : undefined));
  useEffect(() => {
    session.post({ type: "sync", clips: composition.clips });
  }, [composition, selectedId, session]);
  useEffect(() => {
    session.post({ type: "select", id: selectedId ?? null });
  }, [selectedId, session]);
};

export function Preview({ composition, onPick }: { composition: Composition; onPick: () => void }) {
  const { projectId } = useSession();
  const contentPort = useShell((shell) => shell.contentPort);
  const wanted = useProjectState(({ reloads }) => reloads);
  const [shown, setShown] = useState(wanted);
  const { area, space } = useSpace();
  const hasPlayer = useLoadedPlayer();
  const scale = fitInside(composition, space);
  const { width, height } = composition;
  const address = `http://${window.location.hostname}:${contentPort}/${projectId}/`;
  useSyncedClips(composition);
  return (
    <div className="min-h-0 flex-1 p-4">
      <div ref={area} className="grid size-full place-items-center overflow-hidden">
        {hasPlayer && scale > 0 ? (
          <div
            style={{ width: width * scale, height: height * scale }}
            className="relative overflow-hidden bg-stage outline outline-line"
          >
            {[...new Set([shown, wanted])].map((version) => (
              <PlayerFrame
                key={version}
                source={`${address}?version=${version}`}
                width={width}
                height={height}
                scale={scale}
                isActive={version === shown}
                onReady={() => setShown(version)}
                onPick={onPick}
              />
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
