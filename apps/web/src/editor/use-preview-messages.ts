import { type FromPreview, previewSource } from "@b0wer/composition/preview";
import type { HyperframesPlayer } from "@hyperframes/player";
import { type RefObject, useEffect, useRef } from "react";

export const usePreviewMessages = (
  player: RefObject<HyperframesPlayer | null>,
  receive: (message: FromPreview, player: HyperframesPlayer) => void
): void => {
  const latest = useRef(receive);
  latest.current = receive;
  useEffect(() => {
    const listen = ({ data, source }: MessageEvent) => {
      const element = player.current;
      if (
        element &&
        data?.source === previewSource &&
        source === element.iframeElement?.contentWindow
      ) {
        latest.current(data.message as FromPreview, element);
      }
    };
    window.addEventListener("message", listen);
    return () => window.removeEventListener("message", listen);
  }, [player]);
};
