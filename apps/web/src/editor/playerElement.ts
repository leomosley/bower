import type { HyperframesPlayer } from "@hyperframes/player";
import type { RefObject } from "react";

export interface PlayerAttributes {
  readonly ref: RefObject<HyperframesPlayer | null>;
  readonly className: string;
  readonly src: string;
  readonly width: number;
  readonly height: number;
  readonly "disable-click-to-play": boolean;
  readonly "disable-fullscreen": boolean;
  readonly "assets-loading-ui": "none";
}

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "hyperframes-player": PlayerAttributes;
    }
  }
}
